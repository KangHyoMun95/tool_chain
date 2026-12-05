# apps/ai/main.py
# python main.py serve              chạy service (mặc định)
# python main.py backtest [--source file|db] [--refresh] [--since YYYY-MM-DD] [--assume-category 'lobby|category' | --infer-category] [--half-life MINUTES] [--shoe-weight N] [--rule-weights 0.1,0.3] [--rules run,repeat,mirror] [--symmetric] [--shape-model Z,Z] [--structure N] [--shapes N [--shapes-file FILE]]
# python main.py rule-ml [--source file|db] [--refresh] [--since YYYY-MM-DD] [--assume-category 'lobby|category' | --infer-category] [--test-ratio 0.2] [--ml-margin 0.015] [--log-steps N]
# python main.py rule-ml-train [--out FILE] [--source file|db] [--refresh] [--since YYYY-MM-DD] [--test-ratio 0.2] [--ml-margin 0.015]   train + lưu model cho PREDICT_ENGINE=rule-ml-v1
# python main.py verify             so khớp bảng đếm Redis với đếm brute-force từ DB
# python main.py predict            in dự đoán một lần cho các stream đang hoạt động (cần DB)
import argparse
import asyncio
import logging
import os
import sys


def main() -> int:
    ap = argparse.ArgumentParser(description="AI pattern predict")
    sub = ap.add_subparsers(dest="cmd")
    sub.add_parser("serve")
    bt = sub.add_parser("backtest")
    bt.add_argument("--source", choices=["file", "db"], default="file", help="file: data/sessions.parquet (lấy từ DB nếu chưa có); db: đọc DB")
    bt.add_argument("--refresh", action="store_true", help="với --source file: lấy lại từ DB và ghi đè file")
    bt.add_argument("--half-life", type=int, default=None, metavar="MINUTES", help="bán rã trọng số theo độ mới (phút); bỏ trống = tắt (pattern-v1)")
    bt.add_argument("--shoe-weight", type=int, default=1, metavar="N", help="hệ số shoe hiện tại (>= 1, chỉ khi có --half-life)")
    bt.add_argument("--since", default="2026-01-01", metavar="YYYY-MM-DD", help="chỉ lấy ván tạo từ ngày này (mặc định 2026-01-01); DB cũ hơn thì lùi ngày lại")
    bt.add_argument("--assume-category", default=None, metavar="LOBBY|CATEGORY", help='chỉ khi DB thiếu streams/categories/lobbies: gán category này cho mọi ván không nối được, vd "casino|SEXY - BACCARAT" (cần --source db)')
    bt.add_argument("--infer-category", action="store_true", help="chỉ khi DB thiếu streams/categories/lobbies: suy category của từng stream theo tập ký hiệu result (cần --source db; không dùng cùng --assume-category)")
    bt.add_argument("--structure", type=int, default=0, metavar="N", help="thay cho backtest: kiểm định hoán vị (N lần xáo trộn trong shoe, vd 100) xem dữ liệu có hình hơn dữ liệu ngẫu nhiên không")
    bt.add_argument("--shapes", type=int, default=0, metavar="N", help="thay cho backtest: đo trực tiếp các hình đã nêu + cầu bệt + tuần hoàn theo độ trễ (N lần xáo trộn, vd 200)")
    bt.add_argument("--shapes-file", default=None, metavar="FILE", help="với --shapes: file danh sách hình, mỗi dòng `đuôi>dự_đoán` (vd 1221>2); bỏ trống = 10 hình mặc định")
    bt.add_argument("--symmetric", action="store_true", help="pattern-v1 học hình không phụ thuộc ký hiệu (BPPB→B cũng đếm là PBBP→P): gấp đôi dữ liệu mỗi hình; chỉ category 2 ký hiệu predictable")
    bt.add_argument("--shape-model", default="", metavar="Z,Z", help="thay cho backtest: mô hình hình dạng TỰ HỌC (không hình viết sẵn), đi tới theo thời gian, chỉ tính ván có hình; Z = ngưỡng bằng chứng |z|, vd 2.5,3,3.5; trộn vào pattern-v1 theo --rule-weights")
    bt.add_argument("--rule-weights", default="", help="thử trộn luật độ dài đoạn vào %% của pattern-v1, vd 0.1,0.3 (w = trọng số của luật, 0..1)")
    bt.add_argument("--rules", default="run", help="luật hình thù thử nghiệm: run (độ dài đoạn), repeat (lặp lại), mirror (đối xứng); cách nhau bằng dấu phẩy")
    rm = sub.add_parser("rule-ml", help="nhận diện cầu (Rule, RLE) + HistGradientBoosting trên chuỗi 0/1; chỉ backtest, không ghi DB / Redis")
    rm.add_argument("--source", choices=["file", "db"], default="file")
    rm.add_argument("--refresh", action="store_true")
    rm.add_argument("--since", default="2026-01-01", metavar="YYYY-MM-DD")
    rm.add_argument("--assume-category", default=None, metavar="LOBBY|CATEGORY")
    rm.add_argument("--infer-category", action="store_true")
    rm.add_argument("--test-ratio", type=float, default=0.2, help="tỉ lệ shoe mới nhất của mỗi category dùng làm test (0 < r < 1)")
    rm.add_argument("--ml-margin", type=float, default=0.015, help="ML chỉ ghi đè Rule khi |xác suất - ngưỡng| >= giá trị này")
    rm.add_argument("--log-steps", type=int, default=0, metavar="N", help="in N bước đầu của tập test (nhãn gốc: thực tế / rule / ml / chốt)")
    rt = sub.add_parser("rule-ml-train", help="train MỘT model HistGradientBoosting dùng chung và lưu artifact cho service (PREDICT_ENGINE=rule-ml-v1)")
    rt.add_argument("--out", default=None, metavar="FILE", help="file artifact; mặc định env RULE_ML_MODEL_PATH hoặc artifacts/rule_ml_v1.joblib")
    rt.add_argument("--source", choices=["file", "db"], default="db")
    rt.add_argument("--refresh", action="store_true")
    rt.add_argument("--since", default="2026-01-01", metavar="YYYY-MM-DD")
    rt.add_argument("--assume-category", default=None, metavar="LOBBY|CATEGORY")
    rt.add_argument("--infer-category", action="store_true")
    rt.add_argument("--test-ratio", type=float, default=0.2, help="tỉ lệ shoe mới nhất dùng đo holdout (model lưu được train lại trên toàn bộ dữ liệu)")
    rt.add_argument("--ml-margin", type=float, default=0.015, help="lưu vào artifact: ML chỉ ghi đè Rule khi |xác suất - ngưỡng| >= giá trị này")
    sub.add_parser("verify")
    pr = sub.add_parser("predict")
    pr.add_argument("--source", choices=["file", "db"], default="db")
    args = ap.parse_args()

    logging.basicConfig(level=os.environ.get("LOG_LEVEL", "INFO"), format="%(asctime)s %(levelname)s %(message)s")
    cmd = args.cmd or "serve"

    # Mọi lệnh đều cần cấu hình category (config/categories/*.json): sai / thiếu ⇒ KHÔNG chạy, in tất cả lỗi.
    from src.patterns.category_config import CategoryConfigError, load_registry
    try:
        registry = load_registry()
    except CategoryConfigError as e:
        print(e, file=sys.stderr)
        return 1

    if cmd == "serve":
        from src.patterns.service import run
        asyncio.run(run(registry))
    elif cmd == "backtest":
        from src.patterns.pattern_backtest import main as backtest
        from src.patterns.run_rule import RULES
        bad = [x for x in args.rules.split(",") if x.strip() and x.strip() not in RULES]
        if bad:
            print(f"--rules không hợp lệ: {bad}; chọn trong {list(RULES)}", file=sys.stderr)
            return 1
        if args.infer_category and (args.source != "db" or args.assume_category):
            print("--infer-category cần --source db và không dùng cùng --assume-category", file=sys.stderr)
            return 1
        if args.shapes_file:
            from pathlib import Path
            from src.patterns.shapes_test import load_shapes
            if not args.shapes:
                print("--shapes-file cần đi kèm --shapes N (vd --shapes 200)", file=sys.stderr)
                return 1
            if not Path(args.shapes_file).is_file():
                print(f"Không thấy file hình: {args.shapes_file} (tính từ thư mục hiện tại). Dùng file mẫu: --shapes-file shapes.example.txt", file=sys.stderr)
                return 1
            try:
                load_shapes(args.shapes_file)               # kiểm tra định dạng TRƯỚC khi tải dữ liệu từ DB
            except ValueError as e:
                print(e, file=sys.stderr)
                return 1
        assume = None
        if args.assume_category:
            if args.source != "db" or args.assume_category.count("|") != 1:
                print('--assume-category cần --source db và dạng "lobby|category"', file=sys.stderr)
                return 1
            assume = tuple(x.strip() for x in args.assume_category.split("|"))
        backtest(registry, source=args.source, refresh=args.refresh, half_life_minutes=args.half_life, shoe_weight=args.shoe_weight, since=args.since, assume_category=assume, infer_category=args.infer_category, structure=args.structure, shapes=args.shapes, shapes_file=args.shapes_file, symmetric=args.symmetric,
                 shape_model=tuple(float(x) for x in args.shape_model.split(",") if x.strip()),
                 rule_weights=tuple(float(x) for x in args.rule_weights.split(",") if x.strip()),
                 rules=tuple(x.strip() for x in args.rules.split(",") if x.strip()))
    elif cmd == "rule-ml":
        if not 0 < args.test_ratio < 1 or args.ml_margin < 0:
            print("--test-ratio phải trong (0,1) và --ml-margin >= 0", file=sys.stderr)
            return 1
        if args.infer_category and (args.source != "db" or args.assume_category):
            print("--infer-category cần --source db và không dùng cùng --assume-category", file=sys.stderr)
            return 1
        from src.rule_ml.backtest import main as rule_ml
        assume = tuple(x.strip() for x in args.assume_category.split("|")) if args.assume_category else None
        if assume and (args.source != "db" or len(assume) != 2):
            print('--assume-category cần --source db và dạng "lobby|category"', file=sys.stderr)
            return 1
        rule_ml(registry, source=args.source, refresh=args.refresh, since=args.since, assume_category=assume, infer_category=args.infer_category,
                test_ratio=args.test_ratio, ml_margin=args.ml_margin, log_steps=args.log_steps)
    elif cmd == "rule-ml-train":
        if not 0 < args.test_ratio < 1 or args.ml_margin < 0:
            print("--test-ratio phải trong (0,1) và --ml-margin >= 0", file=sys.stderr)
            return 1
        assume = tuple(x.strip() for x in args.assume_category.split("|")) if args.assume_category else None
        if (args.infer_category and (args.source != "db" or assume)) or (assume and (args.source != "db" or len(assume) != 2)):
            print('--infer-category / --assume-category cần --source db (assume dạng "lobby|category", không dùng cùng nhau)', file=sys.stderr)
            return 1
        from pathlib import Path
        from src.rule_ml.artifact import artifact_path
        from src.rule_ml.train import main as rule_ml_train
        return rule_ml_train(registry, Path(args.out) if args.out else artifact_path(), source=args.source, refresh=args.refresh, since=args.since,
                             assume_category=assume, infer_category=args.infer_category, test_ratio=args.test_ratio, ml_margin=args.ml_margin)
    elif cmd == "verify":
        from src.patterns.verify import main as verify
        return verify(registry)
    else:
        from src.patterns.pattern_predict import main as predict
        predict(registry, source=args.source)
    return 0


if __name__ == "__main__":
    sys.exit(main())
