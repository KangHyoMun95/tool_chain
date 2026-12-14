// packages/shared/src/table-import.ts
// Phần DÙNG CHUNG của các bảng import từ file Excel / csv (HÀM THUẦN, không phụ thuộc thư viện): chuẩn hóa và so khớp header, so khớp tên game,
// đọc giờ / phần trăm / văn bản tự do, kiểu lỗi theo dòng. Hiện chỉ BẮN CÁ dùng (`fish-shooting-import.ts`); NỔ HŨ chuyển sang sau bằng PR riêng.
// Đọc file thành bảng: `table-file.ts`.

/** Một lỗi của file import: số dòng trong file (null = lỗi cả file), tên cột (null = không gắn cột), lý do và giá trị gốc của ô (nếu có). */
export interface TableImportIssue {
  row: number | null;
  column: string | null;
  reason: string;
  value?: string;
}

export type Parsed<T> = { ok: true; value: T } | { ok: false; reason: string };

/** NFC + bỏ dấu tiếng Việt (đ → d) + chữ thường + gộp khoảng trắng (kể cả khoảng trắng không ngắt) + trim. */
export function normalizeText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[\s ]+/g, " ")
    .trim();
}

/**
 * Chuẩn hóa tên cột để so khớp: BỎ phần trong ngoặc () (cả （）) rồi `normalizeText`.
 * Vd "Phân tích dữ liệu (%)" → "phan tich du lieu"; "Mức đạn gợi ý (1–10 từng đơn vị)" → "muc dan goi y".
 */
export function normalizeHeader(s: string): string {
  return normalizeText(s.replace(/[(（][^)）]*[)）]/g, " "));
}

export interface ColumnSpec {
  /** Tên cột (so khớp bằng `normalizeHeader`, cũng là tên hiển thị trong thông báo lỗi). */
  title: string;
  /** Bắt buộc có trong header; cột không bắt buộc (vd STT) có thể vắng và không bao giờ bị kiểm tra giá trị. */
  required: boolean;
}

export interface ColumnMatch<K extends string> {
  /** Vị trí cột (0..) của từng cột có trong header. */
  col: Partial<Record<K, number>>;
  /** Cột bắt buộc không có trong header. */
  missing: K[];
  /** Cột xuất hiện nhiều lần trong header. */
  duplicated: K[];
}

/** So khớp header với danh sách cột: BẰNG NHAU sau `normalizeHeader` (không contains). */
export function matchColumns<K extends string>(headerCells: readonly string[], specs: Readonly<Record<K, ColumnSpec>>): ColumnMatch<K> {
  const header = headerCells.map((c) => normalizeHeader(String(c ?? "")));
  const keys = Object.keys(specs) as K[];
  const out: ColumnMatch<K> = { col: {}, missing: [], duplicated: [] };
  for (const k of keys) {
    const want = normalizeHeader(specs[k].title);
    const idx = header.indexOf(want);
    if (idx >= 0) out.col[k] = idx;
    else if (specs[k].required) out.missing.push(k);
    if (header.filter((h) => h === want).length > 1) out.duplicated.push(k);
  }
  return out;
}

export interface NamedGame { vi: string; en: string }

/**
 * Bộ đổi chữ → MÃ game: so khớp BẰNG NHAU (sau `normalizeText`, `_` coi như khoảng trắng) với tên vi, tên en hoặc MÃ; KHÔNG BAO GIỜ contains /
 * startsWith. Kết quả phải là một MÃ trong `dbCodes` (category có thật), ngược lại null; category có trong DB mà chưa có trong `games` chỉ khớp bằng đúng MÃ.
 * Một chữ khớp với hai game khác nhau (bảng game sai) ⇒ coi như không khớp.
 */
export function createNameResolver(games: Readonly<Record<string, NamedGame>>, dbCodes: readonly string[]): (raw: string) => string | null {
  const known = new Set(dbCodes);
  const key = (s: string) => normalizeText(s.replace(/_/g, " "));
  const byName = new Map<string, string | null>();
  const add = (alias: string, code: string) => {
    const k = key(alias);
    if (k === "") return;
    const prev = byName.get(k);
    byName.set(k, prev === undefined || prev === code ? code : null);
  };
  for (const [code, g] of Object.entries(games)) { add(g.vi, code); add(g.en, code); add(code, code); }
  for (const code of dbCodes) add(code, code);
  return (raw) => {
    const code = byName.get(key(raw)) ?? null;
    return code !== null && known.has(code) ? code : null;
  };
}

/** Giờ trong ngày: "9:00", "09:00", "13:59", "13:59:00" (giây phải là 00) hoặc ô giờ của Excel để dạng số (phần của ngày). Kết quả "HH:MM". */
export function parseTimeOfDay(raw: string): Parsed<string> {
  const s = normalizeText(raw);
  let m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(s);
  let h: number, min: number;
  if (m) {
    h = Number(m[1]);
    min = Number(m[2]);
    if (m[3] !== undefined && Number(m[3]) !== 0) return { ok: false, reason: `Giây phải là 00 (nhận "${raw}")` };
  } else if ((m = /^(\d?\.\d+)$/.exec(s)) && Number(s) < 1) {
    const total = Math.round(Number(s) * 1440);   // 0.0520833 = 01:15
    h = Math.floor(total / 60) % 24;
    min = total % 60;
  } else {
    return { ok: false, reason: `Giờ không hợp lệ: "${raw}" (mong đợi HH:MM, ví dụ 09:00 hoặc 9:00)` };
  }
  if (h > 23 || min > 59) return { ok: false, reason: `Giờ ngoài phạm vi 00:00..23:59: "${raw}"` };
  return { ok: true, value: `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}` };
}

/** Phần trăm nguyên 0..100: "80%", "80 %", "80". `label` là tên cột dùng trong thông báo lỗi. */
export function parsePercent(raw: string, label: string): Parsed<number> {
  const m = /^(\d+(?:[.,]\d+)?)\s*%?$/.exec(normalizeText(raw));
  if (!m) return { ok: false, reason: `${label} không hợp lệ: "${raw}" (ví dụ 80% hoặc 80)` };
  const v = Number(m[1].replace(",", "."));
  if (!Number.isInteger(v)) return { ok: false, reason: `${label} phải là số nguyên: "${raw}"` };
  if (v < 0 || v > 100) return { ok: false, reason: `${label} phải trong 0..100: "${raw}"` };
  return { ok: true, value: v };
}

/**
 * Văn bản tự do: bỏ khoảng trắng đầu / cuối, gộp mọi dãy khoảng trắng (kể cả xuống dòng, tab của ô Excel) thành MỘT dấu cách; còn ký tự
 * điều khiển khác (U+0000–U+001F, U+007F–U+009F) hoặc dài quá `max` ký tự ⇒ lỗi. Nội dung KHÔNG được kiểm tra hay dịch.
 */
export function parseFreeText(raw: string, label: string, max: number): Parsed<string> {
  const value = raw.replace(/\s+/g, " ").trim();
  if (/[\u0000-\u001f\u007f-\u009f]/.test(value)) return { ok: false, reason: `${label} chứa ký tự điều khiển không hợp lệ` };
  const len = Array.from(value).length;
  if (len > max) return { ok: false, reason: `${label} dài ${len} ký tự (tối đa ${max})` };
  return { ok: true, value };
}
