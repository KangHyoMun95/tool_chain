# src/rule_ml/symbols.py
# Lớp ánh xạ ký hiệu: mỗi category có 2 ký hiệu `predictable` -> trạng thái nội bộ 0 / 1; mọi ký hiệu khác là trung lập.
# Mọi tầng phía sau (road.py, dataset.py, model.py) chỉ thấy 0 / 1; nhãn gốc chỉ quay lại ở bước in kết quả (to_raw).
from dataclasses import dataclass
from typing import Optional

from ..patterns.category_config import CategoryConfig


@dataclass(frozen=True)
class SymbolMap:
    raw0: str
    raw1: str

    @classmethod
    def from_config(cls, cfg: CategoryConfig) -> Optional["SymbolMap"]:
        """predictable[0] -> 0, predictable[1] -> 1. Category không có đúng 2 ký hiệu predictable thì không áp dụng được (None)."""
        if len(cfg.predictable) != 2:
            return None
        return cls(cfg.predictable[0], cfg.predictable[1])

    def to_state(self, raw: str) -> Optional[int]:
        """0 / 1, hoặc None nếu là ký hiệu trung lập (hòa, ignore_in_pattern, ký hiệu lạ)."""
        if raw == self.raw0:
            return 0
        if raw == self.raw1:
            return 1
        return None

    def to_raw(self, state: int) -> str:
        return self.raw1 if state else self.raw0
