# src/rule_ml/artifact.py
# MỘT file artifact joblib (dict thuần, không phụ thuộc đường import của class):
#   {"model_version", "model", "threshold", "ml_margin", "feature_cols", "pattern_to_id", "trained_at", "n_train", "pattern_hist"}
#   pattern_hist (tùy chọn, file cũ không có): {pattern_name: {"correct", "total"}} = độ đúng của Rule theo loại cầu trên dữ liệu quá khứ lúc train (history.py).
# CHỈ nạp file do chính mình train (joblib / pickle chạy được mã): không nạp file lạ.
import logging
import os
from datetime import datetime, timezone
from pathlib import Path

import joblib

from .features import FEATURES, PATTERN_TO_ID

log = logging.getLogger("rule_ml")

MODEL_VERSION = "rule-ml-v1"
DEFAULT_PATH = "artifacts/rule_ml_v1.joblib"


def artifact_path() -> Path:
    return Path(os.environ.get("RULE_ML_MODEL_PATH") or DEFAULT_PATH)


def save(path: Path, model, threshold: float, ml_margin: float, n_train: int, pattern_hist: dict | None = None) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    joblib.dump({"model_version": MODEL_VERSION, "model": model, "threshold": float(threshold), "ml_margin": float(ml_margin),
                 "feature_cols": list(FEATURES), "pattern_to_id": dict(PATTERN_TO_ID), "trained_at": datetime.now(timezone.utc).isoformat(),
                 "n_train": int(n_train), "pattern_hist": pattern_hist or {}}, tmp)
    os.replace(tmp, path)       # ghi nguyên tử: service đang nạp không thấy file dở


def load(path: Path) -> dict | None:
    """Artifact hợp lệ hoặc None (thiếu file / hỏng / lệch phiên bản, feature_cols, pattern_to_id): service vẫn chạy được ở tầng Rule."""
    if not path.is_file():
        log.warning("Không thấy model rule-ml tại %s: chỉ chạy tầng Rule (huấn luyện bằng `python train_rule_ml.py`)", path)
        return None
    try:
        art = joblib.load(path)
        if (art.get("model_version") != MODEL_VERSION or art.get("feature_cols") != list(FEATURES) or art.get("pattern_to_id") != PATTERN_TO_ID
                or "model" not in art or "threshold" not in art):
            log.error("Model rule-ml %s không khớp phiên bản / feature_cols / pattern_to_id hiện tại: bỏ qua, chỉ chạy tầng Rule (train lại)", path)
            return None
        log.info("Đã nạp model rule-ml %s: %d mẫu train, threshold=%.4f, ml_margin=%s, train lúc %s", path, art.get("n_train", 0), art["threshold"], art["ml_margin"], art["trained_at"])
        return art
    except Exception:
        log.exception("Không nạp được model rule-ml %s: chỉ chạy tầng Rule", path)
        return None
