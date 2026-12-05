# src/rule_ml/sequence.py
# Trạng thái chuỗi của MỘT shoe, dùng CHUNG cho dựng mẫu train (dataset.py) và dự đoán live (live.py) để hai bên không lệch luật.
#
# feed(road_count, state): state = 0 / 1 hoặc None (trung lập).
#   gap = road_count - road_count_trước - 1 (số round thiếu): 1-2 = nhiễu nhẹ, tính như trung lập (giữ mạch); >= 3 = NGẮT mạch (xóa lịch sử cầu).
#   ván trung lập: không vào cụm, chỉ cộng neu_after.
from .road import push_state

GAP_BREAK = 3       # gap >= 3: ngắt mạch
GAP_NOISE = 1       # gap 1-2: nhiễu nhẹ


class ShoeState:
    def __init__(self) -> None:
        self.runs: list[list[int]] = []
        self.neu_after = 0          # số ván trung lập / round thiếu nhẹ kể từ trạng thái chính cuối
        self.last_rc: int | None = None

    def feed(self, road_count: int, state: int | None) -> None:
        if self.last_rc is not None:
            gap = road_count - self.last_rc - 1
            if gap >= GAP_BREAK:
                self.runs, self.neu_after = [], 0
            elif gap >= GAP_NOISE:
                self.neu_after += gap
        self.last_rc = road_count
        if state is None:
            self.neu_after += 1
        else:
            push_state(self.runs, state)
            self.neu_after = 0

    def gap_to(self, next_road_count: int) -> int:
        """Số round thiếu giữa ván cuối đã thấy và round sắp dự đoán (0 nếu liền kề)."""
        return 0 if self.last_rc is None else next_road_count - self.last_rc - 1
