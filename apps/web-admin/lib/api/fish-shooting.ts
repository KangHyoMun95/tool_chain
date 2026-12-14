'use client';

// Lịch dự đoán lobby BẮN CÁ (HOST): GET /categories?lobby_id=FISH_SHOOTING_LOBBY_ID, GET /fish-shooting, POST /fish-shooting/import.
// Mỗi dòng thuộc đúng một category (không có lịch dùng chung). Khóa theo category_id, tên chỉ để hiển thị / nhập trong file.
import { useQuery } from '@tanstack/react-query';
import { FISH_SHOOTING_LOBBY_ID, fishShootingGameName, type FishShootingRow, type TableImportIssue } from '@toolhackchain/shared';
import { ApiError, apiFetch } from './client';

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

/** Category của lobby BẮN CÁ (dropdown lọc, bộ đổi tên → MÃ của cột "Tên game" trong file import). */
export function useFishShootingCategories() {
  return useQuery({
    queryKey: ['fish-shooting-categories'],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<FishShootingCategory[]> => {
      const res = await apiFetch<{ items: { category_id: string; category_name: string }[] }>(
        `/categories?lobby_id=${FISH_SHOOTING_LOBBY_ID}&limit=100`);
      return res.items.map((c) => ({ id: c.category_id, code: c.category_name, name: gameLabel(c.category_name) }));
    },
  });
}

/** Lịch đang hiệu lực (replaced_at IS NULL) của một category, hoặc của mọi category khi `category` = null. */
export async function fetchFishShootingSchedule(category: CategoryFilter): Promise<FishShootingItem[]> {
  const q = category ? `?category_id=${category}` : '';
  return (await apiFetch<{ items: FishShootingItem[] }>(`/fish-shooting${q}`)).items;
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
 */
export async function importFishShootingFile(file: File, headerRow = 1): Promise<ImportResult> {
  const form = new FormData();
  form.append('file', file);
  form.append('header_row', String(headerRow));
  try {
    return await apiFetch<ImportResult>('/fish-shooting/import', { method: 'POST', body: form });
  } catch (e) {
    if (e instanceof ApiError && e.code === 'IMPORT_INVALID') {
      const b = e.body as { issues?: TableImportIssue[]; total_issues?: number };
      throw new FishShootingImportError(b.issues ?? [], b.total_issues ?? b.issues?.length ?? 0);
    }
    throw e;
  }
}

// ---- Định dạng hiển thị (dùng chung hai trang): ô trống hiển thị "—" ----
export const formatPercent = (v: number | null) => (v === null ? '—' : `${v}%`);
export const formatText = (v: string | null) => (v === null || v === '' ? '—' : v);
