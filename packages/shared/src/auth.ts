// packages/shared/src/auth.ts
export const ROLES = ["HOST", "ADMIN", "USER"] as const;
export type Role = (typeof ROLES)[number];

// user_id cố định của ADMIN chính (UUID v4). Không nằm trong migration: tạo bằng CLI
// `create-user --role ADMIN --fixed-admin-id` (xem CLAUDE.md). role_id của các role do DB tự sinh, không có hằng số.
export const MAIN_ADMIN_USER_ID = "9ba6b144-782a-4eae-a8bd-b1d9f3866285";

// lobby "NỔ HŨ" (không có crawler / stream, lịch lucky time do HOST import). PHẢI KHỚP migration V7__no_hu_lobby.sql (lobby_id cố định, không đổi).
export const NO_HU_LOBBY_ID = "7e475c64-eec2-4efc-997d-877dd4b53d0b";

// lobby "BẮN CÁ" (không có crawler / stream, lịch dự đoán do HOST import). PHẢI KHỚP migration V8__fish_shooting_lobby.sql (lobby_id cố định, không đổi).
export const FISH_SHOOTING_LOBBY_ID = "66e274ee-d436-450e-94b7-74896c67dd9d";
