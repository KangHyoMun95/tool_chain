// Dữ liệu giả cho trang thử /dev/preview-design (CHƯA nối API). Kiểu dữ liệu dưới đây là hợp đồng để sau này thay bằng API.

export type Volatility = "stable" | "rising" | "wild";
export type Focus = "low" | "medium" | "high";

/** Khoảng số [from, to]; to = null ⇒ chỉ có một giá trị. */
export type Range = { from: number; to: number | null };

export type ScanState = { status: "scanning"; percent: number } | { status: "done" } | { status: "idle" };

export type TargetSuggestion = {
  /** Tên mục tiêu hiển thị nguyên văn (từ dữ liệu, không dịch). */
  name: string;
  /** Tỷ lệ nổ 0..100. */
  hitRate: number;
};

export type FishingAnalysis = {
  volatility: Volatility;
  cycleMinutes: Range;
  ammo: Range;          // bội số mức đạn, vd x100 – x500
  focus: Focus;
};

export type FishingPreview = {
  scan: ScanState;
  /** null ⇒ chưa có kết quả phân tích (trạng thái rỗng). */
  analysis: FishingAnalysis | null;
  target: TargetSuggestion | null;
};

export type MockScenario = { id: string; label: string; data: FishingPreview };

export const MOCK_SCENARIOS: MockScenario[] = [
  {
    id: "sample",
    label: "Như ảnh mẫu",
    data: {
      scan: { status: "scanning", percent: 86 },
      analysis: { volatility: "stable", cycleMinutes: { from: 12, to: 18 }, ammo: { from: 100, to: 500 }, focus: "high" },
      target: { name: "Cá Boss", hitRate: 78 },
    },
  },
  {
    id: "long",
    label: "Dữ liệu dài / giá trị lớn",
    data: {
      scan: { status: "done" },
      analysis: { volatility: "wild", cycleMinutes: { from: 120, to: 180 }, ammo: { from: 1000, to: 5000 }, focus: "medium" },
      target: { name: "Cá Boss Rồng Vàng Huyền Thoại Siêu Cấp Vô Địch Biển Sâu", hitRate: 100 },
    },
  },
  {
    id: "single",
    label: "Giá trị đơn / tập trung thấp",
    data: {
      scan: { status: "done" },
      analysis: { volatility: "rising", cycleMinutes: { from: 5, to: null }, ammo: { from: 50, to: null }, focus: "low" },
      target: { name: "Cá Mập", hitRate: 8 },
    },
  },
  {
    id: "empty",
    label: "Chưa có dữ liệu",
    data: { scan: { status: "idle" }, analysis: null, target: null },
  },
];

/** Danh sách game giả cho ô chọn game (thật sau này lấy từ category của lobby bắn cá). */
export const MOCK_GAMES: ReadonlyArray<{ id: string; name: string }> = [
  { id: "dragon-king", name: "Bắn Cá Rồng Vàng" },
  { id: "ocean-boss", name: "Bắn Cá Đại Dương" },
  { id: "fortune-fish", name: "Bắn Cá Thần Tài" },
  { id: "shark-hunter", name: "Săn Cá Mập" },
];

/** Giả lập thời gian tải dữ liệu (ms) mỗi lần vào trang / đổi mẫu; chỉ trang thử. */
export const MOCK_LOAD_MS = 1500;
/** Mẫu đặc biệt: giữ nguyên trạng thái "đang tải dữ liệu" để xem skeleton. */
export const LOADING_SCENARIO_ID = "loading";
