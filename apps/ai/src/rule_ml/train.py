# src/rule_ml/train.py
# python main.py rule-ml-train: train HistGradientBoostingClassifier mỗi category và lưu artifact cho service (xem artifact.py).
# Quy trình: (1) in kết quả holdout (shoe mới nhất mỗi category làm test) để biết mô hình có hơn đối chứng không; (2) train lại trên TOÀN BỘ dữ liệu rồi lưu.
import logging
from pathlib import Path

import pandas as pd

from ..patterns.category_config import CategoryRegistry
from ..patterns.dataset import add_segments, load_sessions
from ..patterns.pattern_backtest import infer_categories
from . import artifact
from .backtest import report
from .dataset import build_samples, stream_symbols
from .model import MIN_TRAIN, fit_model, fit_predict

log = logging.getLogger("rule_ml")


def main(registry: CategoryRegistry, out: Path, source: str = "file", refresh: bool = False, since: str = "2026-01-01",
         assume_category: tuple[str, str] | None = None, infer_category: bool = False, test_ratio: float = 0.2, ml_margin: float = 0.05) -> int:
    df = load_sessions(since=since, source=source, refresh=refresh, assume_category=("?", "?") if infer_category else assume_category)
    if infer_category:
        df = infer_categories(df, registry)
    samples = build_samples(add_segments(df), stream_symbols(df, registry))
    if samples.empty:
        print("Không có mẫu nào để train.")
        return 1
    held = fit_predict(samples, test_ratio, ml_margin)
    if not held.empty:
        print("=== Holdout (train trên shoe cũ, đo trên shoe mới nhất) ===")
        report(held[held["is_test"]], held)
    models: dict[str, dict] = {}
    for category, g in samples.groupby("category"):
        if len(g) < MIN_TRAIN or g["target"].nunique() < 2:
            log.warning("Category %s: bỏ qua (%d mẫu, cần >= %d và đủ hai lớp)", category, len(g), MIN_TRAIN)
            continue
        model, threshold = fit_model(g)
        models[str(category)] = {"model": model, "threshold": threshold, "n_train": int(len(g))}
        print(f"Đã train {category}: {len(g)} mẫu, ngưỡng cân bằng {threshold:.4f}")
    if not models:
        print("Không category nào đủ dữ liệu: không ghi artifact.")
        return 1
    artifact.save(out, models, ml_margin)
    print(f"\nĐã lưu {out} ({len(models)} category, ml_margin={ml_margin}). Service tự nạp lại trong ≤ 60 giây (hoặc restart).")
    return 0
