# src/rule_ml/road.py
# Nhận diện cầu bằng Run-Length Encoding. Hàm thuần, không I/O, chỉ làm việc trên chuỗi trạng thái 0 / 1.
#
# runs = [[state, length], ...] (cụm liên tiếp cùng trạng thái); cụm CUỐI là cụm đang diễn ra (độ dài có thể còn tăng).
# Thứ tự ưu tiên khi nhận diện: BET_4PLUS > C_1_1 > cầu nhịp (C_1_2 ... SYMMETRIC) > UNSTABLE > NONE.
#
# Cầu nhịp = chu kỳ độ dài cụm lặp lại, vd C_1_2 = (1,2): A BB A BB ... Khớp ở BIÊN CỤM (không cắt ngang một dải bệt):
#   - các cụm đã hoàn thành phải bằng đúng độ dài kỳ vọng của vị trí trong chu kỳ; cụm cuối đang diễn ra phải <= kỳ vọng;
#   - cần ít nhất 1 chu kỳ trọn vẹn + cụm mở nhịp tiếp theo (số cụm khớp >= m + 1).
#   - cụm cuối chưa đủ độ dài kỳ vọng -> tiếp tục trạng thái cuối; đã đủ -> đổi trạng thái ("theo cầu").
#   - completed_cycles = số chu kỳ đã hoàn thành (cụm cuối chỉ tính khi đã đủ độ dài). == BREAK_AT_CYCLES -> PHÁ CẦU (đảo dự đoán theo cầu).
#   C_1_2 và C_2_1 là CÙNG một nhịp, khác nhau ở chỗ chu kỳ bắt đầu (cụm đầu của đoạn khớp là 1 hay 2); các nhịp khác tương tự.
from dataclasses import dataclass

PATTERN_IDS = ("NONE", "BET_4PLUS", "C_1_1", "C_1_2", "C_2_1", "C_1_3", "C_3_1", "C_2_2", "SYMMETRIC", "UNSTABLE")
PRIORITY_PATTERNS = ("BET_4PLUS", "C_1_1")      # nhóm ưu tiên Rule (ML không được ghi đè)
RHYTHMS: dict[str, tuple[int, ...]] = {
    "C_1_2": (1, 2), "C_2_1": (2, 1), "C_1_3": (1, 3), "C_3_1": (3, 1), "C_2_2": (2, 2),
    "SYMMETRIC": (1, 2, 2, 1),                  # cầu gương: độ dài cụm đọc xuôi / ngược như nhau
}
BET_MIN = 4                 # BET_4PLUS: cụm cuối dài >= 4
C11_MIN_RUNS = 4            # C_1_1: >= 4 cụm cuối đều dài 1
BREAK_AT_CYCLES = 3         # completed_cycles == 3 -> phá cầu
UNSTABLE_WINDOW = 4         # xét 4 bước (chuyển) gần nhất
UNSTABLE_FLIPS = 3          # đổi trạng thái >= 3 / 4 bước mà không khớp cầu nào -> UNSTABLE


@dataclass(frozen=True)
class RoadInfo:
    pattern_id: str
    rule_pred: int          # dự đoán của Rule cho ván chính kế tiếp (0 / 1)
    fallback_pred: int      # dự đoán khi không có cầu: giữ kết quả chính trước đó
    prev_state: int         # trạng thái chính cuối cùng
    run_len: int            # độ dài cụm cuối
    has_pattern: int        # 1 nếu khớp một cầu thật (không tính UNSTABLE / NONE)
    pattern_score: int      # độ mạnh: BET = độ dài cụm cuối, C_1_1 = số cụm 1 liên tiếp, cầu nhịp = số cụm khớp
    completed_cycles: int


def push_state(runs: list[list[int]], state: int) -> None:
    """Thêm một trạng thái chính vào cuối chuỗi cụm (cập nhật tăng dần)."""
    if runs and runs[-1][0] == state:
        runs[-1][1] += 1
    else:
        runs.append([state, 1])


def _match_rhythm(runs: list[list[int]], period: tuple[int, ...]) -> tuple[int, int] | None:
    """(số cụm khớp c, vị trí của cụm cuối trong chu kỳ) tốt nhất, hoặc None. Ưu tiên c lớn, rồi cách đặt chu kỳ bắt đầu đúng đầu đoạn khớp."""
    n, m = len(runs), len(period)
    best: tuple[tuple[int, bool], int] | None = None
    for phase in range(m):
        c = 0
        for d in range(n):
            expect, length = period[(phase - d) % m], runs[n - 1 - d][1]
            if (length > expect) if d == 0 else (length != expect):
                break
            c += 1
        if c >= m + 1:
            key = (c, (phase - (c - 1)) % m == 0)
            if best is None or key > best[0]:
                best = (key, phase)
    return None if best is None else (best[0][0], best[1])


def _flips_in_tail(runs: list[list[int]]) -> int | None:
    """Số lần đổi trạng thái trong UNSTABLE_WINDOW bước gần nhất; None nếu chưa đủ UNSTABLE_WINDOW + 1 trạng thái."""
    if sum(r[1] for r in runs) < UNSTABLE_WINDOW + 1:
        return None
    states: list[int] = []
    for state, length in reversed(runs):
        states.extend([state] * min(length, UNSTABLE_WINDOW + 1 - len(states)))
        if len(states) >= UNSTABLE_WINDOW + 1:
            break
    return sum(1 for a, b in zip(states, states[1:]) if a != b)


def analyze(runs: list[list[int]]) -> RoadInfo | None:
    """Nhận diện cầu từ chuỗi cụm; None nếu chưa có trạng thái chính nào."""
    if not runs:
        return None
    last, run_len = runs[-1]
    base = dict(fallback_pred=last, prev_state=last, run_len=run_len)

    if run_len >= BET_MIN:
        return RoadInfo("BET_4PLUS", last, has_pattern=1, pattern_score=run_len, completed_cycles=0, **base)
    if len(runs) >= C11_MIN_RUNS and all(r[1] == 1 for r in runs[-C11_MIN_RUNS:]):
        k = 0
        for r in reversed(runs):
            if r[1] != 1:
                break
            k += 1
        return RoadInfo("C_1_1", 1 - last, has_pattern=1, pattern_score=k, completed_cycles=0, **base)

    best: tuple[int, str, int] | None = None
    for pid, period in RHYTHMS.items():
        hit = _match_rhythm(runs, period)
        if hit and (best is None or hit[0] > best[0]):
            best = (hit[0], pid, hit[1])
    if best:
        c, pid, phase = best
        period = RHYTHMS[pid]
        expect = period[phase]
        follow = last if run_len < expect else 1 - last
        done = (c - 1) + (1 if run_len == expect else 0)
        cycles = done // len(period)
        pred = 1 - follow if cycles == BREAK_AT_CYCLES else follow
        return RoadInfo(pid, pred, has_pattern=1, pattern_score=c, completed_cycles=cycles, **base)

    flips = _flips_in_tail(runs)
    if flips is not None and flips >= UNSTABLE_FLIPS:
        return RoadInfo("UNSTABLE", last, has_pattern=0, pattern_score=flips, completed_cycles=0, **base)
    return RoadInfo("NONE", last, has_pattern=0, pattern_score=0, completed_cycles=0, **base)
