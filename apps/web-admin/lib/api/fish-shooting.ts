'use client';

// Lịch dự đoán lobby BẮN CÁ (HOST). TẠM THỜI: dữ liệu giả nằm TRONG các hàm dưới đây (CHƯA có API); Mile 4 chỉ thay thân hàm bằng
// GET /categories?lobby_id=FISH_SHOOTING_LOBBY_ID, GET /fish-shooting, POST /fish-shooting/import; kiểu dữ liệu và chữ ký giữ nguyên.
// Mỗi dòng thuộc đúng một category (không có lịch dùng chung). Khóa theo category_id, tên chỉ để hiển thị / nhập trong file.
import { useQuery } from '@tanstack/react-query';
import { FISH_SHOOTING_GAMES, fishShootingGameName, type FishShootingRow, type TableImportIssue } from '@toolhackchain/shared';

/** `code` = MÃ game (category_name trong DB); `name` = tên hiển thị tiếng Việt (web-admin chỉ có tiếng Việt). */
export interface FishShootingCategory { id: string; code: string; name: string }

/** Giá trị bộ lọc: null = "Tất cả" = xem mọi category của lobby (không phải dữ liệu dùng chung). */
export type CategoryFilter = string | null;

export interface FishShootingItem extends Omit<FishShootingRow, 'game'> {
  fish_shooting_id: string;
  category_id: string;
  /** MÃ game; hiển thị bằng `gameLabel`. */
  category_name: string;
}

/** Tên hiển thị của game theo MÃ (tiếng Việt); MÃ lạ ⇒ chính MÃ. */
export const gameLabel = (code: string): string => fishShootingGameName(code, 'vi');

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// --- Dữ liệu giả (xóa khi nối API) ---
const MOCK_CATEGORIES: FishShootingCategory[] = Object.keys(FISH_SHOOTING_GAMES).map((code, i) => ({ id: `mock-category-${i + 1}`, code, name: gameLabel(code) }));
const MOCK_TIMES = ['09:00', '09:15', '09:30', '10:00', '10:45', '13:59'];
function mockItems(): FishShootingItem[] {
  return MOCK_CATEGORIES.flatMap((c, ci) => MOCK_TIMES.map((time, i): FishShootingItem => ({
    fish_shooting_id: `mock-${ci}-${i}`, category_id: c.id, category_name: c.code, time_predict: time,
    analysis_percent: i === 4 ? null : 60 + i * 7,
    fluctuations: i === 4 ? null : ['Ổn định', 'Đang tăng', 'Biến động mạnh'][i % 3],
    circle_est_text: i === 4 ? null : `${10 + i} - ${18 + i} phút`,
    bullet_level_text: i === 4 ? null : 'x100 - x500',
    focus_level_text: i === 4 ? null : ['Cao', 'Trung bình', 'Thấp'][i % 3],
    focus_boss_percent: i === 4 ? null : 78 - i * 9,
  })));
}

/** Category của lobby BẮN CÁ (dropdown lọc, bộ đổi tên → MÃ của cột "Tên game" trong file import). */
export function useFishShootingCategories() {
  return useQuery({
    queryKey: ['fish-shooting-categories'],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<FishShootingCategory[]> => { await sleep(300); return MOCK_CATEGORIES; },
  });
}

/** Lịch đang hiệu lực (replaced_at IS NULL) của một category, hoặc của mọi category khi `category` = null. */
export async function fetchFishShootingSchedule(category: CategoryFilter): Promise<FishShootingItem[]> {
  await sleep(500);
  return mockItems().filter((r) => category === null || r.category_id === category);
}

export interface ImportResult { categories: number; rows: number; replaced: number }

/** Lỗi 400 IMPORT_INVALID: server đọc lại file và còn dòng lỗi; chưa ghi gì. */
export class FishShootingImportError extends Error {
  constructor(readonly issues: TableImportIssue[], readonly totalIssues: number) {
    super('File lịch bắn cá không hợp lệ');
  }
}

/**
 * Gửi chính file đã chọn; server tự đọc và kiểm tra lại (không tin kết quả xem trước ở trình duyệt). Với MỖI game có trong file, lịch đang
 * hiệu lực của game đó được thay (replaced_at = now() rồi thêm dòng mới); game không có trong file giữ nguyên.
 * STUB: không gửi gì, chỉ giả lập thành công.
 */
export async function importFishShootingFile(_file: File, _headerRow = 1): Promise<ImportResult> {
  await sleep(800);
  return { categories: MOCK_CATEGORIES.length, rows: MOCK_TIMES.length * MOCK_CATEGORIES.length, replaced: MOCK_TIMES.length * MOCK_CATEGORIES.length };
}

// ---- Định dạng hiển thị (dùng chung hai trang): ô trống hiển thị "—" ----
export const formatPercent = (v: number | null) => (v === null ? '—' : `${v}%`);
export const formatText = (v: string | null) => (v === null || v === '' ? '—' : v);
