# src/patterns/service.py
# Hai consumer chạy song song trong một process:
#   ai:results       -> cập nhật bảng đếm pattern của stream
#   predict:requests -> tính dự đoán pattern-v1 -> predict:results
# AI KHÔNG ghi bảng nghiệp vụ nào trong DB: chỉ đọc DB (dựng lại bảng đếm) và ghi Redis của riêng nó + predict:results.
import asyncio
import contextlib
import json
import logging
import os
import signal
import socket
import time
from datetime import datetime, timezone

import redis
import redis.asyncio as aioredis

from sqlalchemy import Engine, text

from .category_config import CategoryConfig, CategoryRegistry, load_registry
from .config import (
    CONFIG_REFRESH_SECONDS, DEFAULT_HALF_LIFE_MINUTES, DEFAULT_SHOE_WEIGHT, HISTORY_DB_WINDOW_HOURS, MAX_CONCURRENT_PREDICTIONS,
    MAX_WEIGHT_EXPONENT, MISSING_PREVIOUS_DELAY_S, MISSING_PREVIOUS_RETRIES, REBUILD_SETTLE_SECONDS,
)
from .contract import (
    AI_COUNTER_GROUP, AI_ENGINE_KEY, AI_REBUILD_CHANNEL, AI_PREDICTOR_GROUP, AI_RESULT_STREAM, ENGINES, MODEL_VERSION, PREDICT_REQUEST_STREAM,
    PREDICT_RESULT_STREAM, RULE_ML_MODEL_VERSION, STREAM_MAXLEN, AiResult, PredictRequest, PredictResult, prediction_id,
    recent_key, round_status_key,
)
from .counts import RedisCounts, rebuild
from .db import engine
from .job_config import AiTuning, TuningReader
from .shape_model import ShapeModel, ShapeSettings, apply_shape, build_models, shape_settings
from .pattern import choose_pick, combine_weighted, format_detail, history_before, suffix_patterns, weight_scale
from .redis_io import consume, ensure_group
from ..rule_ml import artifact as rule_ml_artifact
from ..rule_ml.live import predict_live
from ..rule_ml.symbols import SymbolMap

log = logging.getLogger("pattern")
LATE_STATUSES = {"DONE", "GET_RESULT", "SUMMARY_RESULT"}   # quá hạn dự đoán
NO_CONFIG_LOG_INTERVAL_S = 60
ENGINE_CACHE_S = 5          # đọc lại key ai:engine tối đa mỗi 5 giây

# Bù history khi HASH recent thiếu round (Redis restart / mất key): chỉ ĐỌC, đúng (stream_id, road_shoe), round < round hiện tại.
_HISTORY_QUERY = text("""
    SELECT road_count, result FROM game_sessions
    WHERE stream_id = CAST(:stream_id AS uuid) AND road_shoe = :shoe AND road_count < :round
      AND result IS NOT NULL AND created_at > now() - make_interval(hours => :hours)
""")


class AiService:
    def __init__(self, r: aioredis.Redis, db: Engine, registry: CategoryRegistry, tuning: AiTuning, redis_url: str = "",
                 shape_cfg: ShapeSettings | None = None, shapes: dict[str, ShapeModel] | None = None):
        self.r = r
        self.shape_cfg = shape_cfg or ShapeSettings(0.0, 3.0, 30)     # weight 0 = tắt mô hình hình dạng
        self.shapes: dict[str, ShapeModel] = shapes or {}             # cfg.key -> mô hình (gộp mọi stream của category)
        self.db = db
        self.registry = registry
        self.redis_url = redis_url
        self.tuning = tuning         # cấu hình đang áp dụng (job_configs). half_life_minutes chỉ đổi SAU khi rebuild thành công; shoe_weight đổi ngay
        self._last_error: dict[str, float] = {}
        self.counts = RedisCounts(r)
        self.delay_s = int(os.environ.get("AI_ARTIFICIAL_DELAY_MS", "0")) / 1000   # giả lập AI chậm để thử hạn chót
        # Cổng CHỈ cho phần ĐẾM kết quả mới (ai:results): đóng trong lúc dựng lại ⇒ message nằm lại trong stream. Dự đoán KHÔNG bị chặn: nó đọc bảng cũ
        # cùng (t0, half-life) của chúng trong một transaction Redis (RedisCounts.snapshot) cho tới khi rebuild đổi bảng.
        self._count_open = asyncio.Event()
        self._count_open.set()
        self._count_inflight = 0
        self._rebuild_lock = asyncio.Lock()
        self._rebuild_pending = False
        self._need_rebuild = False   # lần dựng lại trước thất bại ⇒ thử lại ở lần đọc cấu hình kế tiếp
        self._tasks: set[asyncio.Task] = set()
        # rule-ml-v1: artifact ML (None = chỉ chạy tầng Rule) và nguồn dự đoán đang chọn
        self.rule_ml_path = rule_ml_artifact.artifact_path()
        self.rule_ml_art: dict | None = None
        self._rule_ml_mtime: float | None = None
        self._engine_cache: tuple[float, str] = (-1e9, MODEL_VERSION)
        self._engine_warned: set[str] = set()

    @contextlib.asynccontextmanager
    async def _counting(self):
        await self._count_open.wait()
        self._count_inflight += 1    # không có await giữa wait() và dòng này nên cổng không thể đóng chen vào
        try:
            yield
        finally:
            self._count_inflight -= 1

    async def rebuild_now(self, reason: str, tuning: AiTuning) -> bool:
        """Dựng lại bảng đếm giữa chừng (không restart) với cấu hình `tuning`; nguyên tử (counts.rebuild). True nếu thành công.

        Chỉ tạm dừng ĐẾM kết quả mới: đóng cổng, chờ handler đếm đang chạy dở, chờ REBUILD_SETTLE_SECONDS cho ingestion ghi nốt batch cuối
        rồi mới đọc DB (ván đã đếm live nhưng chưa vào DB sẽ mất khi đổi bảng, như khi restart). Dự đoán vẫn chạy bằng bảng cũ.
        Thất bại ⇒ log ERROR, bảng và t0 cũ giữ nguyên (counts.rebuild đã xóa key tạm), thử lại ở lần đọc cấu hình sau.
        """
        async with self._rebuild_lock:
            self._rebuild_pending = False
            self._count_open.clear()
            try:
                while self._count_inflight:
                    await asyncio.sleep(0.05)
                await asyncio.sleep(REBUILD_SETTLE_SECONDS)
                log.info("Dựng lại bảng đếm giữa chừng (%s): half_life=%s phút", reason, tuning.half_life_minutes)
                sync_r = redis.from_url(self.redis_url, decode_responses=True)
                try:
                    await asyncio.to_thread(rebuild, sync_r, self.db, self.registry, tuning.half_life_minutes)
                finally:
                    sync_r.close()
                if self.shape_cfg.weight > 0:
                    self.shapes = await asyncio.to_thread(build_models, self.db, self.registry, self.shape_cfg)
                self.tuning, self._need_rebuild = tuning, False
                return True
            except Exception:
                log.exception("Dựng lại bảng đếm giữa chừng THẤT BẠI (%s): giữ nguyên bảng và t0 cũ, thử lại sau %ds", reason, CONFIG_REFRESH_SECONDS)
                self._need_rebuild = True
                return False
            finally:
                self._count_open.set()

    async def refresh_loop(self, reader: TuningReader, stop: asyncio.Event) -> None:
        """Mỗi CONFIG_REFRESH_SECONDS đọc job_configs: AI_HALF_LIFE đổi ⇒ dựng lại; AI_SHOE_WEIGHT đổi ⇒ áp dụng ngay (không dựng lại)."""
        while not stop.is_set():
            with contextlib.suppress(asyncio.TimeoutError):
                await asyncio.wait_for(stop.wait(), CONFIG_REFRESH_SECONDS)
            if stop.is_set():
                return
            await asyncio.to_thread(self.reload_rule_ml)
            try:
                new = await asyncio.to_thread(reader.read)
            except Exception as e:
                log.warning("Không đọc được job_configs (giữ cấu hình hiện tại): %s", e)
                continue
            if new.half_life_minutes != self.tuning.half_life_minutes or self._need_rebuild:
                log.info("AI_HALF_LIFE đổi %s -> %s phút (shoe_weight %s -> %s)", self.tuning.half_life_minutes, new.half_life_minutes,
                         self.tuning.shoe_weight, new.shoe_weight)
                await self.rebuild_now("AI_HALF_LIFE đổi", new)
            elif new.shoe_weight != self.tuning.shoe_weight:
                log.info("AI_SHOE_WEIGHT đổi %s -> %s (áp dụng ngay)", self.tuning.shoe_weight, new.shoe_weight)
                self.tuning = new

    def reload_rule_ml(self, force: bool = False) -> None:
        """Nạp artifact rule-ml (lúc khởi động và khi file đổi mtime, kiểm tra mỗi CONFIG_REFRESH_SECONDS). Lỗi / thiếu file: giữ bản đang dùng (hoặc None = chỉ Rule)."""
        try:
            mtime = self.rule_ml_path.stat().st_mtime
        except OSError:
            mtime = None
        if not force and mtime == self._rule_ml_mtime:
            return
        self._rule_ml_mtime = mtime
        art = rule_ml_artifact.load(self.rule_ml_path)
        if art is not None or mtime is None:
            self.rule_ml_art = art

    async def _engine(self) -> str:
        """Nguồn dự đoán: key Redis ai:engine (nếu có, hợp lệ) > env PREDICT_ENGINE > pattern-v1. Giá trị sai ⇒ log ERROR một lần, dùng pattern-v1."""
        now = time.monotonic()
        if now - self._engine_cache[0] < ENGINE_CACHE_S:
            return self._engine_cache[1]
        try:
            raw = await self.r.get(AI_ENGINE_KEY)
        except Exception as e:
            log.warning("Không đọc được %s (giữ nguồn hiện tại): %s", AI_ENGINE_KEY, e)
            return self._engine_cache[1]
        value = (raw or os.environ.get("PREDICT_ENGINE") or MODEL_VERSION).strip()
        if value not in ENGINES:
            if value not in self._engine_warned:
                self._engine_warned.add(value)
                log.error("Nguồn dự đoán %r không hợp lệ (%s / env PREDICT_ENGINE), dùng %s. Hợp lệ: %s", value, AI_ENGINE_KEY, MODEL_VERSION, ", ".join(ENGINES))
            value = MODEL_VERSION
        if value != self._engine_cache[1]:
            log.info("Nguồn dự đoán đổi: %s -> %s", self._engine_cache[1], value)
        self._engine_cache = (now, value)
        return value

    async def _recent(self, stream_id: str, shoe: int) -> dict[int, str]:
        raw = await self.r.hgetall(recent_key(stream_id, shoe))
        return {int(k): v for k, v in raw.items() if k.isdigit()}

    def _db_history(self, stream_id: str, shoe: int, round_: int) -> dict[int, str]:
        with self.db.connect() as c:
            rows = c.execute(_HISTORY_QUERY, {"stream_id": stream_id, "shoe": shoe, "round": round_, "hours": HISTORY_DB_WINDOW_HOURS})
            return {int(r.road_count): str(r.result) for r in rows}

    @staticmethod
    def _ts(received_at: str) -> float:
        """Thời điểm kết quả được ghi nhận (`received_at`, cùng nghĩa với ended_at khi dựng lại: lúc kết quả được ghi nhận)."""
        try:
            return datetime.fromisoformat(received_at.replace("Z", "+00:00")).timestamp()
        except ValueError:
            return time.time()

    def request_rebuild(self, reason: str) -> bool:
        """Yêu cầu dựng lại bảng đếm (cấu hình hiện tại) ở nền; bỏ qua nếu đang dựng / đã có yêu cầu chờ. True nếu đã nhận yêu cầu."""
        if self._rebuild_lock.locked() or self._rebuild_pending:
            return False
        self._rebuild_pending = True
        task = asyncio.create_task(self.rebuild_now(reason, self.tuning))
        self._tasks.add(task)
        task.add_done_callback(self._tasks.discard)
        return True

    def _maybe_rebuild_for_overflow(self, exponent: float) -> None:
        """Số mũ trọng số vượt MAX_WEIGHT_EXPONENT ⇒ tự dựng lại (đặt lại t0)."""
        if exponent > MAX_WEIGHT_EXPONENT:
            self.request_rebuild("số mũ trọng số vượt ngưỡng")

    def _config(self, key_id: str, what: str) -> CategoryConfig | None:
        """Cấu hình category của stream; không có ⇒ log ERROR (tối đa 1 dòng / phút / category) và trả None (không dự đoán, không đếm)."""
        cfg = self.registry.by_key_id(key_id)
        if cfg is None:
            parts = key_id.split("|")
            k = "|".join(parts[:2])
            now = time.monotonic()
            if now - self._last_error.get(k, -1e9) >= NO_CONFIG_LOG_INTERVAL_S:
                self._last_error[k] = now
                log.error("Category %r không có file định nghĩa trong config/categories: bỏ qua %s (key_id %s)", k, what, key_id)
        return cfg

    async def _history(self, msg: PredictRequest, cfg: CategoryConfig) -> tuple[str, bool, str]:
        """(history, missing_previous, nguồn). Giữ vòng chờ round - 1; HASH vẫn thiếu round nào trong 1..round-1 ⇒ bù từ DB."""
        recent, source = await self._rounds(msg, cfg)
        history, missing = history_before(recent, msg.round, cfg.ignore_in_pattern)
        return history, missing, source

    async def _rounds(self, msg: PredictRequest, cfg: CategoryConfig) -> tuple[dict[int, str], str]:
        """({road_count: ký hiệu gốc} của shoe, nguồn): Redis (recent:*) trước, thiếu round nào trong 1..round-1 thì bù từ DB (không ghi ngược Redis)."""
        recent: dict[int, str] = {}
        for attempt in range(MISSING_PREVIOUS_RETRIES + 1):
            recent = await self._recent(msg.stream_id, msg.shoe)
            _, missing = history_before(recent, msg.round, cfg.ignore_in_pattern)
            if not missing or attempt == MISSING_PREVIOUS_RETRIES:
                break
            await asyncio.sleep(MISSING_PREVIOUS_DELAY_S)

        source = "redis"
        if any(r not in recent for r in range(1, msg.round)):
            try:
                rows = await asyncio.to_thread(self._db_history, msg.stream_id, msg.shoe, msg.round)
                added = sum(1 for r in rows if r not in recent)
                recent = {**rows, **recent}   # HASH ưu tiên; không ghi ngược vào HASH
                source = f"redis+db (+{added} round)"
            except Exception as e:   # DB lỗi: vẫn dự đoán bằng phần có trong Redis
                log.warning("Không đọc được history từ DB cho %s shoe %d round %d: %s", msg.key_id, msg.shoe, msg.round, e)
                source = "redis (db lỗi)"
        return recent, source

    async def on_ai_result(self, msg: AiResult) -> None:
        async with self._counting():
            await self._count_result(msg)

    async def _count_result(self, msg: AiResult) -> None:
        cfg = self._config(msg.key_id, "đếm kết quả")
        if cfg is None:
            return
        if msg.result not in cfg.results:
            log.error("ai:results: result %r không thuộc results của %s (key_id %s), bỏ qua", msg.result, cfg.key, msg.key_id)
            return
        before, missing = history_before(await self._recent(msg.stream_id, msg.shoe), msg.round, cfg.ignore_in_pattern)
        if missing:
            log.warning("ai:results thiếu round %d của stream %s shoe %d khi đếm round %d (bản dựng lại lúc khởi động sẽ sửa)",
                        msg.round - 1, msg.stream_id, msg.shoe, msg.round)
        counted, exponent = await self.counts.add_result(msg.stream_id, msg.shoe, msg.game_session_id, before, msg.result, cfg.predictable,
                                                         self._ts(msg.received_at))
        self._maybe_rebuild_for_overflow(exponent)
        model = self.shapes.get(cfg.key)
        if counted and model is not None:
            model.update(before, msg.result)         # cùng điều kiện idempotent với bảng đếm (ai:counted)
        log.debug("đếm %s shoe %d round %d result=%s: %s", msg.stream_id, msg.shoe, msg.round, msg.result, "mới" if counted else "đã đếm / không predictable")

    async def _pattern_v1_pick(self, msg: PredictRequest, cfg: CategoryConfig, rounds: dict[int, str]) -> dict | None:
        """Kết quả pattern-v1 (cùng bảng đếm / trọng số như đường pattern-v1, KHÔNG trộn mô hình hình dạng) cho ván này, chỉ để lấy % hiển thị của rule-ml-v1.
        Không ghi gì, không ném lỗi: lỗi hoặc không có dự đoán ⇒ None (rule-ml giữ nguyên pick, % rơi về độ tin cậy ML)."""
        try:
            history, _ = history_before(rounds, msg.round, cfg.ignore_in_pattern)
            patterns = suffix_patterns(history)
            snap = await self.counts.snapshot(msg.stream_id, msg.shoe, patterns, cfg.predictable)
            wlookup = None
            if snap.half_life_minutes and snap.t0 is not None:
                combined = combine_weighted(snap.table_w, snap.shoe_w, self.tuning.shoe_weight, weight_scale(time.time(), snap.t0, snap.half_life_minutes),
                                            patterns, cfg.predictable)
                wlookup = lambda _patterns: combined
            res = choose_pick(history, lambda _patterns: snap.raw, cfg.predictable, wlookup=wlookup)
            return res if res.get("pick") is not None and res.get("chosen") else None
        except Exception as e:
            log.warning("rule-ml: không lấy được %% pattern-v1 cho %s shoe %d round %d: %s", msg.key_id, msg.shoe, msg.round, e)
            return None

    async def _predict_rule_ml(self, msg: PredictRequest, cfg: CategoryConfig) -> bool:
        """Dự đoán rule-ml-v1. False = không áp dụng được cho category này (không đúng 2 ký hiệu predictable): caller dùng pattern-v1."""
        sm = SymbolMap.from_config(cfg)
        if sm is None:
            if cfg.key not in self._engine_warned:
                self._engine_warned.add(cfg.key)
                log.warning("rule-ml-v1 không áp dụng cho %s (%d ký hiệu predictable, cần đúng 2): dùng pattern-v1", cfg.key, len(cfg.predictable))
            return False
        rounds, source = await self._rounds(msg, cfg)
        live = await asyncio.to_thread(predict_live, cfg, sm, rounds, msg.round, self.rule_ml_art)
        v1 = await self._pattern_v1_pick(msg, cfg, rounds) if live.pick is not None else None
        if v1 is not None:
            # % HIỂN THỊ = % LỚN NHẤT của pattern-v1 (= confidence của pattern-v1, luôn >= 1/m), lấy nguyên, KHÔNG đảo (1 - p) dù pick rule-ml khác
            # pick pattern-v1; không đổi pick / quyết định Rule + ML. pattern_v1_pick để đối chiếu.
            live.confidence = round(float(v1["confidence"]), 4)
            live.chosen = {**(live.chosen or {}), "pct": {s: round(float(p), 4) for s, p in v1["chosen"]["pct"].items() if p is not None}}
            live.rule_ml = {**(live.rule_ml or {}), "pattern_v1_pct": round(100.0 * live.confidence, 2), "pattern_v1_pick": v1["pick"]}
            live.log += f" pattern_v1_pct={live.rule_ml['pattern_v1_pct']} (pattern_v1_pick={v1['pick']})"
        missing = any(r not in rounds for r in range(1, msg.round))
        log.info("Dự đoán %s shoe %d round %d history=%s%s engine=%s history_used=%s\n  %s\n  => %s", msg.key_id, msg.shoe, msg.round, source,
                 " (THIẾU round trước)" if missing else "", RULE_ML_MODEL_VERSION, live.history_used or "-", live.log, live.pick or "không dự đoán")
        if self.delay_s:
            await asyncio.sleep(self.delay_s)
        result = PredictResult(
            schema_version=1, prediction_id=prediction_id(msg.game_session_id), game_session_id=msg.game_session_id, stream_id=msg.stream_id,
            key_id=msg.key_id, shoe=msg.shoe, round=msg.round, pick=live.pick, confidence=live.confidence, chosen=live.chosen, detail=[],
            history_used=live.history_used, missing_previous=missing, half_life_minutes=None, shoe_weight=None, reason=live.reason,
            model_version=RULE_ML_MODEL_VERSION, created_at=datetime.now(timezone.utc).isoformat(), rule_ml=live.rule_ml,
        )
        await self.r.xadd(PREDICT_RESULT_STREAM, {"payload": result.model_dump_json()}, maxlen=STREAM_MAXLEN, approximate=True)
        return True

    async def on_request(self, msg: PredictRequest) -> None:
        await self._predict(msg)

    async def _predict(self, msg: PredictRequest) -> None:
        cfg = self._config(msg.key_id, "dự đoán")
        if cfg is None:
            return
        status = await self.r.get(round_status_key(msg.game_session_id))
        if status in LATE_STATUSES:
            log.info("Bỏ qua yêu cầu %s shoe %d round %d: ván đã %s", msg.key_id, msg.shoe, msg.round, status)
            return

        if await self._engine() == RULE_ML_MODEL_VERSION and await self._predict_rule_ml(msg, cfg):
            return

        history, missing, source = await self._history(msg, cfg)
        patterns = suffix_patterns(history)
        snap = await self.counts.snapshot(msg.stream_id, msg.shoe, patterns, cfg.predictable)   # một transaction: bảng + (t0, half-life) khớp nhau
        table = snap.raw                                                                        # số lần THẬT (điều kiện >= 3)
        half_life, shoe_weight = snap.half_life_minutes, self.tuning.shoe_weight
        wlookup = None
        if half_life and snap.t0 is not None:
            combined = combine_weighted(snap.table_w, snap.shoe_w, shoe_weight, weight_scale(time.time(), snap.t0, half_life), patterns, cfg.predictable)
            wlookup = lambda _patterns: combined
        else:
            half_life = None
        pick = choose_pick(history, lambda _patterns: table, cfg.predictable, wlookup=wlookup)
        model_version, shape_note = MODEL_VERSION, ""
        model = self.shapes.get(cfg.key) if self.shape_cfg.weight > 0 else None
        if model is not None and pick["pick"] is not None:
            shape = model.predict(history)
            if shape is not None:
                final = apply_shape(pick, shape, self.shape_cfg.weight, cfg.predictable)
                model_version = f"{MODEL_VERSION}+shape:{shape['shape']}"
                shape_note = (f"\n  hình {shape['shape']} (k={shape['k']}, n={shape['n']}, z={shape['z']:+.2f}) => {shape['pick']} {shape['p']:.1%}; "
                              f"pattern-v1 {pick['pick']} {pick['confidence']:.1%} -> sau trộn (w={self.shape_cfg.weight}) {final['pick']} {final['confidence']:.1%}")
                pick = final
        log.info("Dự đoán %s shoe %d round %d history=%s%s\n%s%s", msg.key_id, msg.shoe, msg.round, source,
                 " (THIẾU round trước)" if missing else "", format_detail(pick), shape_note)

        if self.delay_s:
            await asyncio.sleep(self.delay_s)
        result = PredictResult(
            schema_version=1, prediction_id=prediction_id(msg.game_session_id),
            game_session_id=msg.game_session_id, stream_id=msg.stream_id, key_id=msg.key_id,
            shoe=msg.shoe, round=msg.round, missing_previous=missing, model_version=model_version,
            half_life_minutes=half_life, shoe_weight=shoe_weight if half_life else None,
            created_at=datetime.now(timezone.utc).isoformat(), **pick,
        )
        await self.r.xadd(PREDICT_RESULT_STREAM, {"payload": result.model_dump_json()}, maxlen=STREAM_MAXLEN, approximate=True)


async def listen_rebuild(url: str, svc: AiService, stop: asyncio.Event) -> None:
    """Nghe ai:rebuild (Redis Pub/Sub; API publish sau CLEAR_HISTORY) ⇒ AiService.request_rebuild (nguyên tử, không chặn dự đoán). Đang dựng lại mà có tín hiệu thêm thì bỏ qua. Mất kết nối thì tự nghe lại."""
    while not stop.is_set():
        conn = aioredis.from_url(url, decode_responses=True)
        try:
            pubsub = conn.pubsub()
            await pubsub.subscribe(AI_REBUILD_CHANNEL)
            log.info("Đang nghe tín hiệu %s", AI_REBUILD_CHANNEL)
            while not stop.is_set():
                msg = await pubsub.get_message(ignore_subscribe_messages=True, timeout=1.0)
                if msg is None:
                    continue
                try:
                    reason = str(json.loads(msg["data"]).get("reason", "?"))
                except (ValueError, AttributeError):
                    reason = "?"
                if not svc.request_rebuild(f"tín hiệu {AI_REBUILD_CHANNEL}: {reason}"):
                    log.info("Bỏ qua tín hiệu %s (%s): đang dựng lại", AI_REBUILD_CHANNEL, reason)
        except Exception:
            log.exception("Nghe %s lỗi, thử lại sau 3s", AI_REBUILD_CHANNEL)
            await asyncio.sleep(3)
        finally:
            await conn.aclose()


async def run(registry: CategoryRegistry | None = None) -> None:
    registry = registry or load_registry()
    url = os.environ["REDIS_URL"]
    consumer = os.environ.get("AI_CONSUMER_NAME") or socket.gethostname()   # cố định qua các lần restart
    r = aioredis.from_url(url, decode_responses=True)
    stop = asyncio.Event()
    loop = asyncio.get_running_loop()
    for sig in (signal.SIGINT, signal.SIGTERM):
        loop.add_signal_handler(sig, stop.set)

    # Tạo group TRƯỚC khi dựng lại: tin đến trong lúc dựng nằm sẵn trong group, ván đã đếm bị loại bởi ai:counted.
    await ensure_group(r, AI_RESULT_STREAM, AI_COUNTER_GROUP)
    await ensure_group(r, PREDICT_REQUEST_STREAM, AI_PREDICTOR_GROUP)
    db = engine()
    reader = TuningReader(db)
    try:
        tuning = await asyncio.to_thread(reader.read)
    except Exception as e:   # bảng job_configs thiếu (chưa chạy migration V4) / không có quyền SELECT: vẫn chạy với mặc định, đọc lại mỗi phút
        log.error("Không đọc được job_configs (chạy migration V4? user DB chỉ đọc cần SELECT): dùng mặc định half_life=%d phút, shoe_weight=%d: %s",
                  DEFAULT_HALF_LIFE_MINUTES, DEFAULT_SHOE_WEIGHT, e)
        tuning = AiTuning(DEFAULT_HALF_LIFE_MINUTES, DEFAULT_SHOE_WEIGHT)
    sync_r = redis.from_url(url, decode_responses=True)
    try:
        await asyncio.to_thread(rebuild, sync_r, db, registry, tuning.half_life_minutes)
    finally:
        sync_r.close()

    shape_cfg = shape_settings()
    shapes: dict[str, ShapeModel] = {}
    if shape_cfg.weight > 0:
        try:
            shapes = await asyncio.to_thread(build_models, db, registry, shape_cfg)
        except Exception:
            log.exception("Dựng mô hình hình dạng THẤT BẠI: chạy pattern-v1 thuần cho tới lần dựng lại sau")
    svc = AiService(r, db, registry, tuning, url, shape_cfg, shapes)
    svc.reload_rule_ml(force=True)
    log.info("Nguồn dự đoán: env PREDICT_ENGINE=%s (key Redis %s ghi đè nếu có)", os.environ.get("PREDICT_ENGINE") or MODEL_VERSION, AI_ENGINE_KEY)
    log.info("AI service sẵn sàng (consumer=%s, model=%s, half_life=%s phút, shoe_weight=%s, shape_weight=%s z>=%s n>=%s)", consumer, MODEL_VERSION,
             tuning.half_life_minutes or "tắt", tuning.shoe_weight, shape_cfg.weight or "tắt", shape_cfg.z_gate, shape_cfg.min_n)
    await asyncio.gather(
        svc.refresh_loop(reader, stop),
        consume(r, AI_RESULT_STREAM, AI_COUNTER_GROUP, consumer, AiResult, svc.on_ai_result, stop),
        consume(r, PREDICT_REQUEST_STREAM, AI_PREDICTOR_GROUP, consumer, PredictRequest, svc.on_request, stop,
                concurrency=MAX_CONCURRENT_PREDICTIONS),
        listen_rebuild(url, svc, stop),
    )
    await r.aclose()
