# src/rule_ml/backtest.py
# python main.py rule-ml: nạp ván FINISHED, dựng mẫu, train ML, in log từng bước (nhãn gốc) và bảng thống kê trên tập test.
import logging

import numpy as np
import pandas as pd

from ..patterns.category_config import CategoryRegistry
from ..patterns.dataset import add_segments, load_sessions
from ..patterns.pattern_backtest import infer_categories
from .dataset import build_samples, stream_symbols
from .model import DEFAULT_ML_MARGIN, fit_predict
from .road import PRIORITY_PATTERNS
from .symbols import SymbolMap

log = logging.getLogger("rule_ml")


def _pct(x: float) -> str:
    return "—" if x != x else f"{x:.2%}"


def _block(name: str, t: pd.DataFrame) -> dict:
    n = len(t)
    if not n:
        return {"nhóm": name, "số ván": 0}
    r, m, f = t["rule_pred"] == t["target"], t["ml_pred"] == t["target"], t["final_pred"] == t["target"]
    return {"nhóm": name, "số ván": n, "% đúng Rule": _pct(r.mean()), "% đúng ML": _pct(m.mean()), "% cùng ĐÚNG": _pct((r & m).mean()),
            "% cùng SAI": _pct((~r & ~m).mean()), "% đúng Rule+ML": _pct(f.mean()), "sai số ±": f"{1.96 * np.sqrt(f.mean() * (1 - f.mean()) / n):.2%}"}


def _hist(r) -> str:
    return "—" if r["hist_acc_pct"] != r["hist_acc_pct"] else f"{r['hist_acc_pct']:.1f}% (n={int(r['hist_n'])})"


def print_steps(test: pd.DataFrame, symbols: dict[str, tuple[str, SymbolMap]], limit: int) -> None:
    for _, r in test.sort_values(["seg_time", "seg", "road_count"]).head(limit).iterrows():
        sm = symbols[r["stream_id"]][1]
        mark = lambda p: f"{sm.to_raw(int(p))}{'✓' if int(p) == r['target'] else '✗'}"
        print(f"{r['category']} | stream {r['stream_id'][:8]} | shoe {r['shoe']} round {int(r['road_count'])} | thực tế {sm.to_raw(int(r['target']))} | "
              f"rule {mark(r['rule_pred'])} ({r['pattern_name']}, chu kỳ {int(r['completed_cycles'])}) | ml {mark(r['ml_pred'])} p={r['ml_prob']:.2f} ml_conf={r['ml_conf_pct']:.1f}%"
              f"{' mạnh' if r['ml_strong'] else ''} | hist_cầu={_hist(r)} | chốt {mark(r['final_pred'])}")


def report(test: pd.DataFrame, res: pd.DataFrame) -> None:
    prio = test["pattern_name"].isin(PRIORITY_PATTERNS)
    base_prev = (test["fallback_pred"] == test["target"]).mean()
    base_major = np.mean([(g["target"] == round(res[(res["category"] == c) & ~res["is_test"]]["target"].mean())).mean() for c, g in test.groupby("category")])
    print(pd.DataFrame([_block("TẤT CẢ", test), _block("nhóm ưu tiên Rule (BET_4PLUS, C_1_1)", test[prio]),
                        _block("nhóm xét ML (còn lại)", test[~prio]), _block("  trong đó ML đủ mạnh (áp dụng)", test[~prio & test["ml_strong"]]),
                        _block("  trong đó ML yếu (giữ Rule)", test[~prio & ~test["ml_strong"]])]).to_string(index=False))
    print(f"\nĐối chứng (cùng tập test): giữ kết quả trước {_pct(base_prev)} | luôn chọn lớp nhiều hơn của train {_pct(base_major)}")

    by = test.groupby("pattern_name").apply(lambda t: pd.Series({"số ván": len(t), "% đúng Rule": t["rule_pred"].eq(t["target"]).mean(),
                                                                  "% đúng ML": t["ml_pred"].eq(t["target"]).mean(), "% đúng Rule+ML": t["final_pred"].eq(t["target"]).mean(),
                                                                  "ml_conf_pct TB": t["ml_conf_pct"].mean(), "pattern_hist_acc_pct TB": t["hist_acc_pct"].mean(),
                                                                  "hist: ván có số": t["hist_acc_pct"].notna().sum()}),
                                           include_groups=False)
    print("\nTheo loại cầu:")
    print(by.round(4).to_string())
    print("\nml_conf_pct = độ tin cậy ML (xác suất nhánh ml_pred, dùng điều phối); pattern_hist_acc_pct = % đúng của Rule theo từng loại cầu trên các ván ĐÃ CÓ KẾT QUẢ trước thời điểm dự đoán (không nhìn trước; cầu < 30 mẫu thì không có số).")
    print("Lưu ý: sai số ± là khoảng 95% của % đúng Rule+ML; nếu khoảng này còn chứa 50% hoặc chứa % của đối chứng thì chưa có bằng chứng hơn ngẫu nhiên.")


def main(registry: CategoryRegistry, source: str = "file", refresh: bool = False, since: str = "2026-01-01", assume_category: tuple[str, str] | None = None,
         infer_category: bool = False, test_ratio: float = 0.2, ml_margin: float = DEFAULT_ML_MARGIN, log_steps: int = 0) -> None:
    df = load_sessions(since=since, source=source, refresh=refresh, assume_category=("?", "?") if infer_category else assume_category)
    if infer_category:
        df = infer_categories(df, registry)
    df = add_segments(df)
    symbols = stream_symbols(df, registry)
    samples = build_samples(df, symbols)
    if samples.empty:
        print("Không có mẫu nào (không stream hợp lệ, hoặc mọi ván bị ngắt mạch / trung lập).")
        return
    res = fit_predict(samples, test_ratio, ml_margin)
    if res.empty:
        print(f"{len(samples)} mẫu nhưng không category nào đủ dữ liệu train để chạy ML.")
        return
    test = res[res["is_test"]]
    print(f"{len(samples)} mẫu từ {len(symbols)} stream; test = {len(test)} mẫu (shoe mới nhất, tỉ lệ {test_ratio:.0%}); ml_margin={ml_margin}\n")

    if log_steps:
        print_steps(test, symbols, log_steps)
        print()

    report(test, res)
