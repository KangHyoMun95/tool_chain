// packages/shared/src/fish-shooting-games.ts
// Danh sách game của lobby BẮN CÁ. DB (categories.category_name) chỉ lưu MÃ (UPPER_SNAKE_CASE); tên hiển thị (vi / en) và file ảnh nằm ở đây.
// Thứ tự hiển thị lấy từ categories.sort_order trong DB (khối INSERT categories trong V8__fish_shooting_lobby.sql, đang để comment). SỬA Ở ĐÂY ⇒ sửa V8 (trước khi chạy) / migration mới.
// Ảnh: apps/web-portal/public/images/categories/<image>.<ext>, `image` = MÃ viết thường (lower_snake_case).

export type FishShootingGameLocale = "vi" | "en";
export type FishShootingGame = { vi: string; en: string; image: string };

// TODO: điền danh sách game thật (MÃ phải khớp category_name trong migration).
export const FISH_SHOOTING_GAMES: Readonly<Record<string, FishShootingGame>> = {
  EXAMPLE_GAME: { vi: "TODO tên tiếng Việt", en: "TODO English name", image: "example_game" },
};

/** Tên hiển thị của game theo ngôn ngữ; MÃ chưa khai báo ⇒ trả lại chính MÃ. */
export function fishShootingGameName(code: string, locale: FishShootingGameLocale): string {
  return FISH_SHOOTING_GAMES[code]?.[locale] ?? code;
}
