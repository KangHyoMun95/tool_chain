/**
 * Trạng thái hiển thị của khung giờ hiện tại:
 * empty = category chưa có lịch; locked = chưa trả phí (chỉ có khung giờ + nút mở khóa);
 * loading = đang tải lịch / đang mở khóa (skeleton); ready = đã có chi tiết.
 */
export type Phase = "empty" | "locked" | "loading" | "ready";
