// Lịch dự đoán của lobby BẮN CÁ. TẠM THỜI: dữ liệu giả nằm TRONG các hàm dưới đây (CHƯA có API); Mile 4 chỉ thay thân hàm bằng apiGet / apiPost,
// kiểu dữ liệu và chữ ký giữ nguyên. Quy tắc dự kiến giống NỔ HŨ: mọi trường chi tiết là dữ liệu TRẢ PHÍ (`details`), chưa trả phí thì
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

const MOCK_LATENCY_MS = 1200;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// --- Dữ liệu giả (xóa khi nối API) ---
const MOCK_SLOT_MINUTES = 15;
const unlocked = new Set<string>();
const MOCK_DETAILS: FishShootingDetails = {
  analysisPercent: 86, fluctuations: "Ổn định", circleText: "12 - 18 phút", bulletText: "x100 - x500", focusText: "Cao", focusBossPercent: 78,
};
function mockSlot(): { id: string; time: string; nextAt: number } {
  const now = new Date();
  const start = Math.floor((now.getHours() * 60 + now.getMinutes()) / MOCK_SLOT_MINUTES) * MOCK_SLOT_MINUTES;
  const hh = String(Math.floor(start / 60)).padStart(2, "0"), mm = String(start % 60).padStart(2, "0");
  const next = new Date(now); next.setHours(0, start + MOCK_SLOT_MINUTES, 0, 0);
  return { id: `${hh}:${mm}`, time: `${hh}:${mm}`, nextAt: next.getTime() };
}

export async function fetchFishShootingWindow(categoryId: string): Promise<FishShootingWindow> {
  await sleep(MOCK_LATENCY_MS);
  const slot = mockSlot();
  return {
    scheduleEmpty: false, fishShootingId: slot.id, timePredict: slot.time, nextAt: slot.nextAt,
    details: unlocked.has(`${categoryId}|${slot.id}`) ? MOCK_DETAILS : null,
  };
}

/** "Bắt đầu phân tích": (Mile 4) server trừ phí, không hoàn; đã trả cho khung này thì không trừ. Trả chi tiết. */
export async function unlockFishShooting(categoryId: string, fishShootingId: string): Promise<FishShootingDetails> {
  await sleep(MOCK_LATENCY_MS);
  unlocked.add(`${categoryId}|${fishShootingId}`);
  return MOCK_DETAILS;
}
