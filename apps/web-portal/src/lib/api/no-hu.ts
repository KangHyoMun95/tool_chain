// Lucky time của lobby NỔ HŨ (API: GET /no-hu/categories/:id/current, POST /no-hu/categories/:id/unlock).
// Quy tắc nằm ở server (apps/api/src/no-hu): "ván" = một dòng lucky_time; dòng hiện tại = dòng có time_lucky gần nhất TRƯỚC giờ hiện tại
// (quay vòng qua nửa đêm); chi tiết của khung hiện tại chỉ có sau khi user trả phí (không hoàn); đã trả rồi thì xem lại miễn phí.
// Hết điểm ⇒ 402 INSUFFICIENT_BALANCE khi bấm phân tích; lucky_time_id cũ ⇒ 409 STALE_LUCKY_TIME (tải lại).
import { apiGet, apiPost } from "./client";
import { notifyBalanceChanged } from "./me";

/** Chi tiết của một dòng lucky time. Cột rỗng = null: giao diện để trống. */
export type LuckyDetails = {
  confidence: number;            // 0..100
  indicator: string | null;      // "Xu hướng hiện tại"
  circleText: string | null;     // "Chu kỳ dự kiến": văn bản từ file (vd "20 - 30 vòng"), hiển thị nguyên văn
  luckyTimeText: string | null;  // "Thời điểm đẹp": văn bản từ file (vd "Trong 10 phút tiếp theo"), hiển thị nguyên văn
  rtp: number | null;            // "Biến động RTP" (%)
};

export type LuckyWindow = {
  scheduleEmpty: boolean;
  /** Dòng hiện tại: null khi không có lịch. */
  luckyTimeId: string | null;
  timeLucky: string | null;      // "HH:MM"
  /** Thời điểm (epoch ms, theo đồng hồ của trình duyệt) của dòng tiếp theo, đích của countdown. null khi không có lịch. */
  nextAt: number | null;
  /** confidence của các dòng đứng trước dòng hiện tại (cũ → mới, tối đa HISTORY_ROWS). KHÔNG gồm dòng hiện tại. */
  history: number[];
  /** null = user chưa trả phí cho khung hiện tại. */
  details: LuckyDetails | null;
};

export const HISTORY_ROWS = 15;
/** Chờ thêm một chút sau mốc để server chắc chắn đã sang dòng mới khi countdown về 0. */
const NEXT_PADDING_MS = 700;

type ApiDetails = {
  confidence: number; indicator: string | null; circle_est_text: string | null; lucky_time_text: string | null; rtp: number | null;
};
type ApiWindow = {
  schedule_empty: boolean; lucky_time_id: string | null; time_lucky: string | null;
  next_at: number | null; server_time: number; history: number[]; details: ApiDetails | null;
};

const toDetails = (d: ApiDetails): LuckyDetails => ({
  confidence: d.confidence, indicator: d.indicator, circleText: d.circle_est_text, luckyTimeText: d.lucky_time_text, rtp: d.rtp,
});

export async function fetchLuckyWindow(categoryId: string): Promise<LuckyWindow> {
  const w = await apiGet<ApiWindow>(`/no-hu/categories/${categoryId}/current`);
  // Đổi mốc của server sang đồng hồ trình duyệt để countdown không lệch khi máy khách sai giờ.
  const skew = Date.now() - w.server_time;
  return {
    scheduleEmpty: w.schedule_empty, luckyTimeId: w.lucky_time_id, timeLucky: w.time_lucky,
    nextAt: w.next_at === null ? null : w.next_at + skew + NEXT_PADDING_MS,
    history: w.history, details: w.details ? toDetails(w.details) : null,
  };
}

/** "Bấm phân tích": server trừ PREDICTION_FEE (không hoàn; đã trả cho khung này thì không trừ) rồi trả chi tiết. */
export async function unlockLucky(categoryId: string, luckyTimeId: string): Promise<LuckyDetails> {
  const details = toDetails(await apiPost<ApiDetails>(`/no-hu/categories/${categoryId}/unlock`, { lucky_time_id: luckyTimeId }));
  notifyBalanceChanged();
  return details;
}
