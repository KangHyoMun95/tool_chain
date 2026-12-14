// packages/shared/src/fish-shooting-games.ts
// Danh sách game của lobby BẮN CÁ. DB (categories.category_name) chỉ lưu MÃ (UPPER_SNAKE_CASE); tên hiển thị (vi / en) và file ảnh nằm ở đây.
// Thứ tự hiển thị lấy từ categories.sort_order trong DB (khối INSERT categories trong V8__fish_shooting_lobby.sql, đang để comment). SỬA Ở ĐÂY ⇒ sửa V8 (trước khi chạy) / migration mới.
// Ảnh: apps/web-portal/public/images/categories/<image>.<ext>, `image` = MÃ viết thường (lower_snake_case).

export type FishShootingGameLocale = "vi" | "en";
export type FishShootingGame = { vi: string; en: string; image: string };

// TODO: điền danh sách game thật (MÃ phải khớp category_name trong migration).
export const FISH_SHOOTING_GAMES: Readonly<Record<string, FishShootingGame>> = {
  GIAI_DAC_BIET_RAP_XIEC: { vi: "Giải Đặc Biệt Rạp Xiếc", en: "Giải Đặc Biệt Rạp Xiếc", image: "giai_dac_biet_rap_xiec"},
  JACKPOT_DANH_CA: { vi: "Jackpot Đánh Cá", en: "Jackpot Đánh Cá", image: "jackpot_danh_ca"},
  CAU_CA_MAY_MAN: { vi: "Câu Cá May Mắn", en: "Câu Cá May Mắn", image: "cau_ca_may_man"},
  THO_SAN_NGOI_SAO: { vi: "Thợ Săn Ngôi Sao", en: "Thợ Săn Ngôi Sao", image: "tho_san_ngoi_sao"},
  CAU_CA_HU_VANG_TOC_DO: { vi: "Câu Cá Hũ Vàng Tốc Độ", en: "Câu Cá Hũ Vàng Tốc Độ", image: "cau_ca_hu_vang_toc_do"},
  CAY_PHAT_TAI: { vi: "Cây Phát Tài", en: "Cây Phát Tài", image: "cay_phat_tai"},
  JACKPOT_VUA_TAI_LOC: { vi: "Jackpot Vua Tài Lộc", en: "Jackpot Vua Tài Lộc", image: "jackpot_vua_tai_loc"},
  OCEAN_PALACE_LOOT: { vi: "Ocean Palace Loot", en: "Ocean Palace Loot", image: "ocean_palace_loot"},
  DOAN_BAO_TRUYEN_KY: { vi: "Đoản Bảo Truyền Kỳ", en: "Đoản Bảo Truyền Kỳ", image: "doan_bao_truyen_ky"},
  JACKPOT_VUA_DAI_DUONG: { vi: "Jackpot Vua Đại Dương", en: "Jackpot Vua Đại Dương", image: "jackpot_vua_dai_duong"},
  BAN_CA_VUONG_GIA: { vi: "Bắn Cá Vương Giả", en: "Bắn Cá Vương Giả", image: "ban_ca_vuong_gia"},
  TAM_TIEN_BAN_CA: { vi: "Tam Tiên Bắn Cá", en: "Tam Tiên Bắn Cá", image: "tam_tien_ban_ca"},
  BAN_CA_THAN_TAI: { vi: "Bắn Cá Thần Tài", en: "Bắn Cá Thần Tài", image: "ban_ca_than_tai"},
  MONKEY_KING_FISHING: { vi: "Monkey King Fishing", en: "Monkey King Fishing", image: "monkey_king_fishing"},
  DANH_CA_VUI_VE: { vi: "Đánh Cá Vui Vẻ", en: "Đánh Cá Vui Vẻ", image: "danh_ca_vui_ve"},
  NHA_TU_BAN_KHUNG_LONG: { vi: "Nhà Tư Bản Khủng Long", en: "Nhà Tư Bản Khủng Long", image: "nha_tu_ban_khung_long"},
  NHA_TU_BAN_KHUNG_LONG_2: { vi: "Nhà Tư Bản Khủng Long 2", en: "Nhà Tư Bản Khủng Long 2", image: "nha_tu_ban_khung_long_2"},
  THAN_TAI_BAN_CA: { vi: "Thần Tài Bắn Cá", en: "Thần Tài Bắn Cá", image: "than_tai_ban_ca"},
  BAN_CA_LONG_CHAU: { vi: "Bắn Cá Long Châu", en: "Bắn Cá Long Châu", image: "ban_ca_long_chau"},
  BAN_CA_NGU_LONG: { vi: "Bắn Cá Ngũ Long", en: "Bắn Cá Ngũ Long", image: "ban_ca_ngu_long"},
};

/** Tên hiển thị của game theo ngôn ngữ; MÃ chưa khai báo ⇒ trả lại chính MÃ. */
export function fishShootingGameName(code: string, locale: FishShootingGameLocale): string {
  return FISH_SHOOTING_GAMES[code]?.[locale] ?? code;
}
