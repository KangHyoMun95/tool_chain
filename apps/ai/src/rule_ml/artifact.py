# src/rule_ml/artifact.py
# Artifact mô hình ML (joblib): dict thuần để không phụ thuộc đường import của class.
#   {"version", "trained_at", "ml_margin", "feature_cols", "models": {category_key: {"model", "threshold", "n_train"}}}
# CHỈ nạp file do chính mình train (joblib / pickle chạy được mã): không nạp file lạ.
import logging
import os
from datetime import datetime, timezone
from pathlib import Path

import joblib

from .features import FEATURES

log = logging.getLogger("rule_ml")

ARTIFACT_VERSION = "rule-ml-v1"
DEFAULT_PATH = "models/rule_ml.joblib"


def artifact_path() -> Path:
    return Path(os.environ.get("RULE_ML_MODEL_PATH") or DEFAULT_PATH)


def save(path: Path, models: dict[str, dict], ml_margin: float) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    joblib.dump({"version": ARTIFACT_VERSION, "trained_at": datetime.now(timezone.utc).isoformat(), "ml_margin": ml_margin,
                 "feature_cols": list(FEATURES), "models": models}, tmp)
    os.replace(tmp, path)       # ghi nguyên tử: service đang nạp không thấy file dở


def load(path: Path) -> dict | None:
    """Artifact hợp lệ hoặc None (thiếu file / hỏng / lệch feature_cols): service vẫn chạy được ở tầng Rule."""
    if not path.is_file():
        log.warning("Không thấy model rule_ml tại %s: chỉ chạy tầng Rule (huấn luyện bằng `python main.py rule-ml-train`)", path)
        return None
    try:
        art = joblib.load(path)
        if art.get("version") != ARTIFACT_VERSION or art.get("feature_cols") != list(FEATURES) or not isinstance(art.get("models"), dict):
            log.error("Model rule_ml %s không khớp phiên bản / feature_cols hiện tại: bỏ qua, chỉ chạy tầng Rule (train lại)", path)
            return None
        log.info("Đã nạp model rule_ml %s: %d category (%s), ml_margin=%s, train lúc %s", path, len(art["models"]), ", ".join(sorted(art["models"])),
                 art["ml_margin"], art["trained_at"])
        return art
    except Exception:
        log.exception("Không nạp được model rule_ml %s: chỉ chạy tầng Rule", path)
        return None
