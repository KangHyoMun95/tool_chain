# apps/ai/train_rule_ml.py
# Train model rule-ml-v1 (một artifact duy nhất). Cùng tham số với `python main.py rule-ml-train`:
#   python train_rule_ml.py [--out artifacts/rule_ml_v1.joblib] [--source db|file] [--since YYYY-MM-DD] [--test-ratio 0.2] [--ml-margin 0.015]
import sys

import main

if __name__ == "__main__":
    sys.argv = [sys.argv[0], "rule-ml-train", *sys.argv[1:]]
    sys.exit(main.main())
