import { apiGet, apiPost } from "./client";
import { notifyBalanceChanged } from "./me";

// Lịch dự đoán của lobby BẮN CÁ (API: GET /fish-shooting/categories/:id/current, POST /fish-shooting/categories/:id/unlock). Quy tắc nằm ở server: mọi trường chi tiết là dữ liệu TRẢ PHÍ (`details`), chưa trả phí thì
// `details = null` và chỉ có khung giờ; đã trả cho khung đó thì xem lại miễn phí.

/** Chi tiết của một khung giờ (dữ liệu trả phí). Cột rỗng = null: giao diện để trống. Các trường text hiển thị NGUYÊN VĂN. */
export type FishShootingDetails = {
  analysisPercent: number | null;     // 0..100: tiến trình / độ hoàn tất phân tích
  fluctuations: string | null;        // "Biến động game"
  circleText: string | null;          // "Chu kỳ nổ ước tính"
  bulletText: string | null;          // "Mức đạn gợi ý"
  focusText: string | null;           // "Độ tập trung cá"
  focusBossPercent: number | null;    // 0..100: tỷ lệ nổ của mục tiêu Boss
};

export type FishShootingWindow = {
  scheduleEmpty: boolean;
  /** Khung hiện tại: null khi category chưa có lịch. */
  fishShootingId: string | null;
  timePredict: string | null;         // "HH:MM"
  /** Thời điểm (epoch ms, đồng hồ trình duyệt) của khung kế tiếp; null khi không có lịch. */
  nextAt: number | null;
  /** null = user chưa trả phí cho khung hiện tại. */
  details: FishShootingDetails | null;
};

/** Chờ thêm một chút sau mốc để server chắc chắn đã sang khung mới khi countdown về 0. */
const NEXT_PADDING_MS = 700;

type ApiDetails = {
  analysis_percent: number | null; fluctuations: string | null; circle_est_text: string | null;
  bullet_level_text: string | null; focus_level_text: string | null; focus_boss_percent: number | null;
};
type ApiWindow = {
  schedule_empty: boolean; fish_shooting_id: string | null; time_predict: string | null;
  next_at: number | null; server_time: number; details: ApiDetails | null;
};

const toDetails = (d: ApiDetails): FishShootingDetails => ({
  analysisPercent: d.analysis_percent, fluctuations: d.fluctuations, circleText: d.circle_est_text,
  bulletText: d.bullet_level_text, focusText: d.focus_level_text, focusBossPercent: d.focus_boss_percent,
});

export async function fetchFishShootingWindow(categoryId: string): Promise<FishShootingWindow> {
  const w = await apiGet<ApiWindow>(`/fish-shooting/categories/${categoryId}/current`);
  // Đổi mốc của server sang đồng hồ trình duyệt để countdown không lệch khi máy khách sai giờ.
  const skew = Date.now() - w.server_time;
  return {
    scheduleEmpty: w.schedule_empty, fishShootingId: w.fish_shooting_id, timePredict: w.time_predict,
    nextAt: w.next_at === null ? null : w.next_at + skew + NEXT_PADDING_MS,
    details: w.details ? toDetails(w.details) : null,
  };
}

/** "Bắt đầu phân tích": server trừ phí (không hoàn; đã trả cho khung này thì không trừ) rồi trả chi tiết. */
export async function unlockFishShooting(categoryId: string, fishShootingId: string): Promise<FishShootingDetails> {
  const details = toDetails(await apiPost<ApiDetails>(`/fish-shooting/categories/${categoryId}/unlock`, { fish_shooting_id: fishShootingId }));
  notifyBalanceChanged();
  return details;
}
