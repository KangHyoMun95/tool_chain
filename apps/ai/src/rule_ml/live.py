# src/rule_ml/live.py
# Dự đoán live (rule-ml-v1) cho MỘT ván: hàm thuần (đồng bộ, CPU), không I/O. Service gọi qua asyncio.to_thread.
# Đầu vào: cấu hình category, lịch sử các round trước của (stream, shoe) dạng {road_count: ký hiệu gốc}, round cần dự đoán, artifact (có thể None).
from dataclasses import dataclass, field
from typing import Optional

import pandas as pd

from ..patterns.category_config import CategoryConfig
from .features import FEATURES, decide, feature_row
from .history import lookup
from .road import analyze
from .sequence import GAP_BREAK, ShoeState
from .symbols import SymbolMap

MAX_CONFIDENCE = 0.9
HISTORY_CHARS = 10


@dataclass
class LivePick:
    reason: str                                   # OK | NOT_ENOUGH_HISTORY
    history_used: str
    pick: Optional[str] = None
    confidence: Optional[float] = None
    chosen: Optional[dict] = None
    rule_ml: Optional[dict] = None                # xem RuleMlDetail ở contract.py
    log: str = ""


def _tail_states(runs: list[list[int]], n: int) -> list[int]:
    out: list[int] = []
    for state, length in reversed(runs):
        out.extend([state] * min(length, n - len(out)))
        if len(out) >= n:
            break
    return out[::-1]


def predict_live(cfg: CategoryConfig, sm: SymbolMap, rounds: dict[int, str], round_: int, art: dict | None) -> LivePick:
    st = ShoeState()
    for rc in sorted(r for r in rounds if r < round_):
        st.feed(rc, sm.to_state(rounds[rc]))
    tail = "".join(sm.to_raw(s) for s in _tail_states(st.runs, HISTORY_CHARS))
    gap_next = st.gap_to(round_)
    if not st.runs or gap_next >= GAP_BREAK:
        why = "chưa có kết quả chính nào" if not st.runs else f"round thiếu {gap_next} >= {GAP_BREAK} (ngắt mạch)"
        return LivePick("NOT_ENOUGH_HISTORY", tail, log=f"rule-ml: không dự đoán ({why})")

    info = analyze(st.runs)
    prob = threshold = None
    margin = float((art or {}).get("ml_margin", 0.0))
    if art is not None:
        prob = float(art["model"].predict_proba(pd.DataFrame([feature_row(info, st.neu_after, gap_next)])[FEATURES])[0, 1])
        threshold = float(art["threshold"])
    final, decider = decide(info, prob, threshold, margin)
    ml_pred = None if prob is None else int(prob >= threshold)
    pick = sm.to_raw(final)
    # Không có % thủ công: độ tin cậy = xác suất của ML cho ký hiệu được chọn; không có model thì 0.5 (không có thông tin).
    conf = 0.5 if prob is None else min(prob if final == 1 else 1 - prob, MAX_CONFIDENCE)
    other = sm.raw0 if pick == sm.raw1 else sm.raw1
    ml_conf = None if prob is None else round(100.0 * (prob if ml_pred == 1 else 1 - prob), 2)           # độ tin cậy ML (điều phối)
    hist_pct, hist_n = lookup((art or {}).get("pattern_hist"), info.pattern_id)                         # tỉ lệ đúng theo cầu trong quá khứ (hiển thị)
    detail = {"pattern_name": info.pattern_id, "completed_cycles": info.completed_cycles, "pattern_score": info.pattern_score, "decider": decider,
              "rule_pred": sm.to_raw(info.rule_pred), "ml_pred": None if ml_pred is None else sm.to_raw(ml_pred),
              "ml_prob": None if prob is None else round(prob, 4), "threshold": None if threshold is None else round(threshold, 4),
              "ml_margin": margin if art is not None else None,
              "ml_conf_pct": ml_conf, "pattern_hist_acc_pct": hist_pct, "pattern_hist_n": hist_n}
    text = (f"rule-ml: {info.pattern_id} (chu kỳ {info.completed_cycles}, điểm {info.pattern_score}) rule_pred={detail['rule_pred']} "
            f"ml_pred={detail['ml_pred']} ml_prob={detail['ml_prob']} ngưỡng={detail['threshold']} ml_conf_pct={ml_conf} "
            f"pattern_hist_acc_pct={hist_pct} (n={hist_n}) decider={decider} final_pick={pick}")
    return LivePick("OK", tail, pick, round(conf, 4), {"k": len(tail), "pattern": tail, "occurrences": float(info.pattern_score), "pct": {pick: round(conf, 4), other: round(1 - conf, 4)}},
                    detail, text)
