# src/rule_ml/model.py
# MỘT HistGradientBoostingClassifier dùng chung cho mọi game / stream (đầu vào đã chuẩn hóa về trạng thái 0 / 1) + điều phối Rule / ML.
import logging

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier

from .features import CATEGORICAL, FEATURES
from .road import PRIORITY_PATTERNS

log = logging.getLogger("rule_ml")

MIN_TRAIN = 200         # ít hơn: không train
DEFAULT_ML_MARGIN = 0.015


def split_by_shoe(samples: pd.DataFrame, test_ratio: float) -> pd.Series:
    """Cột is_test: chia THEO (stream_id, shoe) theo thời gian (shoe cũ -> train, shoe mới nhất -> test); mọi mẫu cùng một shoe nằm cùng một phía."""
    order = samples.groupby("seg")["seg_time"].min().sort_values()
    n_test = max(1, int(round(len(order) * test_ratio))) if len(order) >= 2 else 0
    return samples["seg"].isin(set(order.index[len(order) - n_test:]))


def fit_model(train: pd.DataFrame) -> tuple[HistGradientBoostingClassifier, float]:
    """(mô hình, ngưỡng cân bằng). threshold = float(y_train.mean()): xác suất >= ngưỡng ⇒ dự đoán 1."""
    model = HistGradientBoostingClassifier(max_depth=4, learning_rate=0.05, max_iter=200, categorical_features=[FEATURES.index(c) for c in CATEGORICAL], random_state=42)
    model.fit(train[FEATURES], train["target"])
    return model, float(train["target"].mean())


def fit_predict(samples: pd.DataFrame, test_ratio: float, ml_margin: float) -> pd.DataFrame:
    """Thêm cột is_test, ml_prob (P(trạng thái kế = 1)), threshold, ml_pred, ml_strong, final_pred. Rỗng nếu không đủ dữ liệu train."""
    out = samples.copy()
    out["is_test"] = split_by_shoe(out, test_ratio)
    train = out[~out["is_test"]]
    if len(train) < MIN_TRAIN or train["target"].nunique() < 2 or not out["is_test"].any():
        log.warning("Không đủ dữ liệu để train (train %d mẫu, test %d mẫu; cần train >= %d và đủ hai lớp)", len(train), int(out["is_test"].sum()), MIN_TRAIN)
        return pd.DataFrame()
    model, threshold = fit_model(train)
    out["ml_prob"] = model.predict_proba(out[FEATURES])[:, 1]
    out["threshold"] = threshold
    out["ml_pred"] = (out["ml_prob"] >= threshold).astype(int)
    # Độ tin cậy của ML (0..100): xác suất của nhánh ml_pred. Cổng điều phối vẫn là |ml_prob - threshold| >= ml_margin (cùng artifact, không đổi).
    out["ml_conf_pct"] = 100.0 * np.where(out["ml_pred"] == 1, out["ml_prob"], 1 - out["ml_prob"])
    out["ml_strong"] = (out["ml_prob"] - threshold).abs() >= ml_margin
    out["priority_rule"] = out["pattern_name"].isin(PRIORITY_PATTERNS)
    # Ưu tiên Rule cho BET_4PLUS / C_1_1; còn lại ML chỉ thắng khi tín hiệu đủ mạnh, yếu thì giữ rule_pred.
    out["final_pred"] = np.where(~out["priority_rule"] & out["ml_strong"], out["ml_pred"], out["rule_pred"])
    return out
