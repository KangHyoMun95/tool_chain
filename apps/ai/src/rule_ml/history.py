# src/rule_ml/history.py
# pattern_hist_acc_pct: tỉ lệ đoán ĐÚNG THỰC TẾ của riêng từng loại cầu (pattern_name) theo dự đoán của Rule (rule_pred), dùng để HIỂN THỊ
# (khác ml_conf_pct = độ tin cậy của ML, dùng để điều phối Rule / ML).
#
# Không nhìn trước tương lai:
#   - backtest (add_hist_acc): với mỗi mẫu chỉ tính các mẫu đã CÓ KẾT QUẢ trước thời điểm dự đoán của nó (t_res của mẫu cũ < t_pred của mẫu này);
#     cộng dồn theo thời gian thật (không theo thứ tự shoe) nên shoe chạy song song giữa các stream không rò rỉ;
#   - live: bảng (đúng / tổng theo cầu) tính một lần lúc train từ các ván trong quá khứ, lưu trong artifact (pattern_hist).
# Loại cầu chưa đủ MIN_HIST_N mẫu thì không có số (None / NaN), không đoán.
import numpy as np
import pandas as pd

MIN_HIST_N = 30


def _ns(s: pd.Series) -> np.ndarray:
    return pd.to_datetime(s, utc=True).astype("int64").to_numpy()


def add_hist_acc(samples: pd.DataFrame) -> pd.DataFrame:
    """Thêm hist_n (số mẫu cùng loại cầu đã có kết quả trước t_pred) và hist_acc_pct (0..100, NaN nếu hist_n < MIN_HIST_N)."""
    out = samples.reset_index(drop=True).copy()
    t_pred, t_res = _ns(out["t_pred"]), _ns(out["t_res"])
    correct = (out["rule_pred"] == out["target"]).to_numpy().astype(np.int64)
    hist_n = np.zeros(len(out), dtype=np.int64)
    hist_acc = np.full(len(out), np.nan)
    for _, idx in out.groupby("pattern_name").indices.items():
        order = idx[np.argsort(t_res[idx], kind="stable")]
        ts = t_res[order]
        cum = np.concatenate([[0], np.cumsum(correct[order])])
        pos = np.searchsorted(ts, t_pred[idx], side="left")        # số mẫu có t_res < t_pred
        hist_n[idx] = pos
        hist_acc[idx] = np.where(pos >= MIN_HIST_N, 100.0 * cum[pos] / np.maximum(pos, 1), np.nan)
    out["hist_n"], out["hist_acc_pct"] = hist_n, hist_acc
    return out


def build_table(samples: pd.DataFrame) -> dict[str, dict[str, int]]:
    """{pattern_name: {"correct", "total"}} trên mọi mẫu (lưu vào artifact lúc train)."""
    ok = (samples["rule_pred"] == samples["target"]).groupby(samples["pattern_name"]).agg(["sum", "count"])
    return {str(k): {"correct": int(r["sum"]), "total": int(r["count"])} for k, r in ok.iterrows()}


def lookup(table: dict | None, pattern_name: str) -> tuple[float | None, int]:
    """(pattern_hist_acc_pct 0..100 hoặc None nếu thiếu bảng / chưa đủ mẫu, số mẫu)."""
    row = (table or {}).get(pattern_name)
    if not row or row["total"] < MIN_HIST_N:
        return None, int(row["total"]) if row else 0
    return round(100.0 * row["correct"] / row["total"], 2), int(row["total"])
