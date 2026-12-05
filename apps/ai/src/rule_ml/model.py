# src/rule_ml/model.py
# HistGradientBoostingClassifier + điều phối Rule / ML. Mỗi category một mô hình: ý nghĩa 0 / 1 (predictable[0] / [1]) chỉ nhất quán trong một category.
import logging

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier

from .features import CATEGORICAL, FEATURES
from .road import PRIORITY_PATTERNS

log = logging.getLogger("rule_ml")

MIN_TRAIN = 200         # ít hơn: không train (category bị bỏ khỏi bảng ML)


def split_by_shoe(samples: pd.DataFrame, test_ratio: float) -> pd.Series:
    """Cột is_test: chia THEO SHOE theo thời gian (shoe cũ -> train, shoe mới nhất -> test) trong từng category, không trộn mẫu cùng shoe qua hai phía."""
    is_test = pd.Series(False, index=samples.index)
    for _, g in samples.groupby("category"):
        order = g.groupby("seg")["seg_time"].min().sort_values()
        n_test = max(1, int(round(len(order) * test_ratio))) if len(order) >= 2 else 0
        test_segs = set(order.index[len(order) - n_test:])
        is_test.loc[g.index[g["seg"].isin(test_segs)]] = True
    return is_test


def fit_model(train: pd.DataFrame) -> tuple[HistGradientBoostingClassifier, float]:
    """(mô hình, ngưỡng cân bằng). Ngưỡng = tỉ lệ lớp 1 của TẬP TRAIN: xác suất >= ngưỡng ⇒ dự đoán 1."""
    model = HistGradientBoostingClassifier(max_depth=4, learning_rate=0.05, max_iter=200, categorical_features=[FEATURES.index(c) for c in CATEGORICAL], random_state=42)
    model.fit(train[FEATURES], train["target"])
    return model, float(train["target"].mean())


def fit_predict(samples: pd.DataFrame, test_ratio: float, ml_margin: float) -> pd.DataFrame:
    """Thêm cột is_test, ml_prob (P(trạng thái kế = 1)), threshold, ml_pred, ml_strong, final_pred. Category thiếu dữ liệu train bị loại."""
    samples = samples.copy()
    samples["is_test"] = split_by_shoe(samples, test_ratio)
    parts = []
    for category, g in samples.groupby("category"):
        train, test = g[~g["is_test"]], g[g["is_test"]]
        if len(train) < MIN_TRAIN or train["target"].nunique() < 2 or test.empty:
            log.warning("Category %s: bỏ qua ML (train %d mẫu, test %d mẫu; cần train >= %d và đủ hai lớp)", category, len(train), len(test), MIN_TRAIN)
            continue
        model, threshold = fit_model(train)
        g = g.copy()
        g["ml_prob"] = model.predict_proba(g[FEATURES])[:, 1]
        g["threshold"] = threshold
        parts.append(g)
    if not parts:
        return pd.DataFrame()
    out = pd.concat(parts)
    out["ml_pred"] = (out["ml_prob"] >= out["threshold"]).astype(int)
    out["ml_strong"] = (out["ml_prob"] - out["threshold"]).abs() >= ml_margin
    out["priority_rule"] = out["pattern_name"].isin(PRIORITY_PATTERNS)
    # Ưu tiên Rule cho BET_4PLUS / C_1_1; còn lại ML chỉ thắng khi tín hiệu đủ mạnh, yếu thì giữ rule_pred.
    out["final_pred"] = np.where(~out["priority_rule"] & out["ml_strong"], out["ml_pred"], out["rule_pred"])
    return out
