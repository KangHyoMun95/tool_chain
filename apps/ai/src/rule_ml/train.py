# src/rule_ml/train.py
# Train MỘT model rule-ml-v1 và lưu một artifact duy nhất (artifact.py). Chạy: `python train_rule_ml.py` (hoặc `python main.py rule-ml-train`).
# Quy trình: (1) holdout: train trên các (stream_id, shoe) cũ, đo trên shoe mới nhất, in % đúng Rule / ML / cùng đúng / cùng sai; (2) train lại trên TOÀN BỘ dữ liệu rồi lưu.
import logging
from pathlib import Path

from ..patterns.category_config import CategoryRegistry
from ..patterns.dataset import add_segments, load_sessions
from ..patterns.pattern_backtest import infer_categories
from . import artifact
from .backtest import report
from .dataset import build_samples, stream_symbols
from .history import build_table
from .model import DEFAULT_ML_MARGIN, MIN_TRAIN, fit_model, fit_predict

log = logging.getLogger("rule_ml")


def main(registry: CategoryRegistry, out: Path, source: str = "db", refresh: bool = False, since: str = "2026-01-01",
         assume_category: tuple[str, str] | None = None, infer_category: bool = False, test_ratio: float = 0.2, ml_margin: float = DEFAULT_ML_MARGIN) -> int:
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
    if len(samples) < MIN_TRAIN or samples["target"].nunique() < 2:
        print(f"Không đủ dữ liệu ({len(samples)} mẫu, cần >= {MIN_TRAIN} và đủ hai lớp): không ghi artifact.")
        return 1
    model, threshold = fit_model(samples)
    artifact.save(out, model, threshold, ml_margin, len(samples), build_table(samples))
    print(f"\nĐã lưu {out}: {len(samples)} mẫu, threshold={threshold:.4f}, ml_margin={ml_margin}. Service tự nạp lại trong <= 60 giây (hoặc restart).")
    return 0
