# src/rule_ml/features.py
# Đặc trưng cho ML và luật điều phối Rule / ML (dùng chung train, backtest và live).
from .road import PATTERN_IDS, PRIORITY_PATTERNS, RoadInfo

# Đầu ra của Rule (rule_pred, pattern_id, has_pattern, pattern_score, completed_cycles) + ngữ cảnh ván (curr_state, run_len, neu_after, fallback_pred).
FEATURES = ["rule_pred", "pattern_id", "has_pattern", "pattern_score", "completed_cycles", "curr_state", "run_len", "neu_after", "fallback_pred"]
PATTERN_TO_ID = {name: i for i, name in enumerate(PATTERN_IDS)}
CATEGORICAL = ["pattern_id"]


def feature_row(info: RoadInfo, neu_after: int, gap_next: int) -> dict:
    return {"curr_state": info.prev_state, "run_len": info.run_len, "neu_after": neu_after, "gap_next": gap_next,
            "pattern_id": PATTERN_TO_ID[info.pattern_id], "has_pattern": info.has_pattern, "pattern_score": info.pattern_score,
            "completed_cycles": info.completed_cycles, "rule_pred": info.rule_pred, "fallback_pred": info.fallback_pred}


def decide(info: RoadInfo, ml_prob: float | None, threshold: float | None, margin: float) -> tuple[int, str]:
    """(dự đoán cuối 0 / 1, decider). Ưu tiên Rule cho BET_4PLUS / C_1_1; còn lại ML chỉ ghi đè khi |p - ngưỡng| >= margin."""
    if info.pattern_id in PRIORITY_PATTERNS:
        return info.rule_pred, "rule_priority"
    if ml_prob is None or threshold is None:
        return info.rule_pred, "rule_no_model"
    if abs(ml_prob - threshold) >= margin:
        return int(ml_prob >= threshold), "ml"
    return info.rule_pred, "rule_weak_ml"
