# src/rule_ml/dataset.py
# Dựng bảng mẫu (mỗi dòng = một thời điểm dự đoán, sau mỗi ván) từ game_sessions, chỉ dùng thông tin ĐÃ BIẾT tại thời điểm đó.
#
# Xử lý trong một shoe (segment), theo road_count; gap = (road_count sau - road_count trước) - 1 = số round bị thiếu:
#   - ván trung lập (hòa / ignore_in_pattern / ký hiệu lạ): bỏ qua khi ghép cụm, đếm vào neu_after, chuỗi vẫn liên tục;
#   - gap 1-2 trước một ván: nhiễu nhẹ, tính như trung lập (cộng vào neu_after), giữ mạch;
#   - gap >= 3 trước một ván: NGẮT mạch (xóa lịch sử cầu, bắt đầu lại); gap_next >= 3 (round sắp dự đoán cách quá xa): bỏ cặp dự đoán đó.
# Mẫu: sau ván i (đã có >= 1 trạng thái chính), mục tiêu = trạng thái của ván i+1; ván i+1 trung lập thì không chấm (như `draw` ở backtest chính).
import logging

import pandas as pd

from ..patterns.category_config import CategoryRegistry
from .road import PATTERN_IDS, analyze, push_state
from .symbols import SymbolMap

log = logging.getLogger("rule_ml")

GAP_BREAK = 3       # gap >= 3: ngắt mạch
GAP_NOISE = 1       # gap 1-2: nhiễu nhẹ


def stream_symbols(df: pd.DataFrame, registry: CategoryRegistry) -> dict[str, tuple[str, SymbolMap]]:
    """stream_id -> (khóa category, SymbolMap). Bỏ stream không có file category hoặc không có đúng 2 ký hiệu predictable."""
    out: dict[str, tuple[str, SymbolMap]] = {}
    for sid, sdf in df.groupby("stream_id", sort=False):
        cfg = registry.get(str(sdf["lobby_name"].iloc[0]), str(sdf["category_name"].iloc[0]))
        if cfg is None:
            log.error("Bỏ qua stream %s: category %r / %r không có file định nghĩa trong config/categories", sid, sdf["lobby_name"].iloc[0], sdf["category_name"].iloc[0])
            continue
        sm = SymbolMap.from_config(cfg)
        if sm is None:
            log.warning("Bỏ qua stream %s: category %s có %d ký hiệu predictable (cần đúng 2)", sid, cfg.key, len(cfg.predictable))
            continue
        out[str(sid)] = (cfg.key, sm)
    return out


def build_samples(df: pd.DataFrame, symbols: dict[str, tuple[str, SymbolMap]]) -> pd.DataFrame:
    """df đã có cột segment (patterns.dataset.add_segments). Trả bảng mẫu; cột seg_time = thời điểm ván đầu của shoe (để chia train / test theo thời gian)."""
    rows: list[dict] = []
    for (sid, seg), g in df.groupby(["stream_id", "segment"], sort=False):
        if str(sid) not in symbols:
            continue
        category, sm = symbols[str(sid)]
        g = g.sort_values("road_count").drop_duplicates("road_count")
        rcs, raws = g["road_count"].tolist(), g["result"].tolist()
        shoe = g["road_shoe"].iloc[0] if "road_shoe" in g.columns else seg
        seg_time = g["created_at"].min()
        runs: list[list[int]] = []
        neu_after = 0
        for i, (rc, raw) in enumerate(zip(rcs, raws)):
            gap_prev = rc - rcs[i - 1] - 1 if i else 0
            if gap_prev >= GAP_BREAK:
                runs, neu_after = [], 0
            elif gap_prev >= GAP_NOISE:
                neu_after += gap_prev
            state = sm.to_state(raw)
            if state is None:
                neu_after += 1
            else:
                push_state(runs, state)
                neu_after = 0
            if i + 1 >= len(rcs) or not runs:
                continue
            gap_next = rcs[i + 1] - rc - 1
            target = sm.to_state(raws[i + 1])
            if gap_next >= GAP_BREAK or target is None:
                continue
            info = analyze(runs)
            rows.append({
                "category": category, "stream_id": str(sid), "shoe": shoe, "seg": seg, "seg_time": seg_time, "road_count": rcs[i + 1],
                "prev_state": info.prev_state, "run_len": info.run_len, "neu_after": neu_after, "gap_next": gap_next,
                "pattern_id": PATTERN_IDS.index(info.pattern_id), "pattern_name": info.pattern_id, "has_pattern": info.has_pattern,
                "pattern_score": info.pattern_score, "completed_cycles": info.completed_cycles,
                "rule_pred": info.rule_pred, "fallback_pred": info.fallback_pred, "target": target,
            })
    return pd.DataFrame(rows)
