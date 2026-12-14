// packages/shared/src/fish-shooting-import.ts
// Parse bảng lịch dự đoán lobby BẮN CÁ (import từ file Excel / csv). HÀM THUẦN: nhận bảng ô dạng text (dòng đầu là header) và trả các dòng đã tách
// + danh sách lỗi (số dòng, cột, lý do, giá trị gốc). Đọc file thành bảng: `fish-shooting-file.ts`. Dùng ở trình duyệt (xem trước) và ở API (import thật).
import { matchColumns, parseFreeText, parsePercent, parseTimeOfDay, type ColumnSpec, type TableImportIssue } from "./table-import";

/**
 * Cột của file import. So khớp header: bỏ dấu, bỏ phần trong ngoặc (), không phân biệt hoa / thường và khoảng trắng thừa, rồi so BẰNG NHAU.
 * STT không bắt buộc và không bao giờ kiểm tra; 8 cột còn lại bắt buộc CÓ MẶT trong header (giá trị của 6 cột sau Thời gian được để trống).
 */
export const FISH_SHOOTING_COLUMNS = {
  stt: { title: "STT", required: false },
  game: { title: "Tên game", required: true },
  time: { title: "Thời gian dự đoán", required: true },
  analysis: { title: "Phân tích dữ liệu (%)", required: true },
  fluctuations: { title: "Biến động game", required: true },
  circle: { title: "Chu kỳ nổ ước tính (khoảng phút)", required: true },
  bullet: { title: "Mức đạn gợi ý (1–10 từng đơn vị; 10–300 tăng 10)", required: true },
  focus: { title: "Độ tập trung cá", required: true },
  boss: { title: "Đề xuất bắn cá Boss (%)", required: true },
} as const satisfies Record<string, ColumnSpec>;
export type FishShootingColumnKey = keyof typeof FISH_SHOOTING_COLUMNS;
/** Cột có giá trị (không gồm STT). */
export type FishShootingDataKey = Exclude<FishShootingColumnKey, "stt">;

/** Tên cột hiển thị (bỏ phần trong ngoặc): "Phân tích dữ liệu", "Mức đạn gợi ý", ... */
export const fishShootingColumnLabel = (k: FishShootingColumnKey): string => FISH_SHOOTING_COLUMNS[k].title.replace(/\s*\(.*\)\s*$/, "");

/** Một dòng đã tách, các trường trùng tên cột của bảng `fish_shooting` (ô trống ⇒ null). */
export interface FishShootingRow {
  /** MÃ game do `resolveGame` trả về (không truyền ⇒ chữ gốc của file). Luôn có giá trị. */
  game: string;
  time_predict: string;          // "HH:MM"
  analysis_percent: number | null;     // 0..100, số nguyên
  fluctuations: string | null;
  circle_est_text: string | null;
  bullet_level_text: string | null;
  focus_level_text: string | null;
  focus_boss_percent: number | null;   // 0..100, số nguyên
}

export interface FishShootingParsed {
  /** Dòng hợp lệ (đã bỏ dòng lỗi) kèm số dòng trong file. */
  rows: Array<{ row: number; data: FishShootingRow }>;
  /** Mọi lỗi: không bỏ qua im lặng dòng nào. */
  issues: TableImportIssue[];
  /** Mọi dòng có dữ liệu (kể cả dòng lỗi) theo thứ tự file, để hiển thị xem trước. */
  preview: Array<{ row: number; cells: Record<FishShootingDataKey, string>; data: FishShootingRow | null; issues: TableImportIssue[] }>;
}

export const FISH_SHOOTING_MAX_ROWS = 2000;
/** Độ dài tối đa của cột văn bản (ký tự, sau khi gộp khoảng trắng); cùng giới hạn với NỔ HŨ. Chỉ kiểm ở parser, DB không có CHECK. */
export const FISH_SHOOTING_TEXT_MAX = 100;

const DATA_KEYS = (Object.keys(FISH_SHOOTING_COLUMNS) as FishShootingColumnKey[]).filter((k): k is FishShootingDataKey => k !== "stt");

/**
 * Tách bảng text thành các dòng lịch BẮN CÁ. `table[0]` là header (dòng đầu tiên có ô không trống; dòng trống phía trên được bỏ qua nhưng vẫn tính
 * vào số dòng); firstRow = số dòng (trong file) của `table[0]`, mặc định 1.
 * resolveGame: đổi chữ trong cột "Tên game" thành MÃ (`createNameResolver`, so khớp BẰNG NHAU, không contains); null ⇒ lỗi dòng. Trùng giờ xét RIÊNG từng game.
 * Chỉ "Tên game" và "Thời gian dự đoán" bắt buộc có giá trị; 6 cột còn lại để trống ⇒ null. Dòng trống hoàn toàn bị bỏ qua.
 * Thiếu hoặc lặp cột bắt buộc ⇒ lỗi cả file (rows rỗng).
 */
export function parseFishShootingTable(table: string[][], firstRow = 1, resolveGame?: (raw: string) => string | null): FishShootingParsed {
  const out: FishShootingParsed = { rows: [], issues: [], preview: [] };
  const blank = (r: string[]) => r.every((c) => (c ?? "").toString().trim() === "");
  const headerAt = table.findIndex((r) => !blank(r));
  if (headerAt < 0) {
    out.issues.push({ row: null, column: null, reason: "File trống" });
    return out;
  }

  const m = matchColumns(table[headerAt], FISH_SHOOTING_COLUMNS);
  const quoted = (ks: FishShootingColumnKey[]) => ks.map((k) => `"${FISH_SHOOTING_COLUMNS[k].title}"`).join(", ");
  if (m.missing.length) {
    out.issues.push({ row: firstRow + headerAt, column: null, reason: `Thiếu cột bắt buộc: ${quoted(m.missing)}` });
    return out;
  }
  if (m.duplicated.length) {
    out.issues.push({ row: firstRow + headerAt, column: null, reason: `Cột xuất hiện nhiều lần: ${quoted(m.duplicated)}` });
    return out;
  }
  const col = m.col as Record<FishShootingColumnKey, number>;

  const seen = new Map<string, number>();   // khóa: game + giờ
  let dataRows = 0;
  for (let i = headerAt + 1; i < table.length; i++) {
    const cells = table[i];
    if (blank(cells)) continue;
    const rowNo = firstRow + i;
    if (++dataRows > FISH_SHOOTING_MAX_ROWS) {
      out.issues.push({ row: rowNo, column: null, reason: `File có quá ${FISH_SHOOTING_MAX_ROWS} dòng dữ liệu` });
      break;
    }
    const raw = Object.fromEntries(DATA_KEYS.map((k) => [k, String(cells[col[k]] ?? "").normalize("NFC").trim()])) as Record<FishShootingDataKey, string>;
    const rowIssues: TableImportIssue[] = [];
    const fail = (k: FishShootingDataKey, reason: string) => rowIssues.push({ row: rowNo, column: fishShootingColumnLabel(k), reason, value: raw[k] });

    const data: Partial<FishShootingRow> = {};
    let gameCode: string | null = null;
    if (raw.game === "") fail("game", "Thiếu giá trị");
    else {
      const code = resolveGame ? resolveGame(raw.game) : raw.game;
      if (code === null) fail("game", `Game không khớp: "${raw.game}" (dùng đúng tên tiếng Việt, tiếng Anh hoặc mã của game)`);
      else { data.game = code; gameCode = code; }
    }
    if (raw.time === "") fail("time", "Thiếu giá trị");
    else {
      const r = parseTimeOfDay(raw.time);
      if (!r.ok) fail("time", r.reason);
      else {
        data.time_predict = r.value;
        if (gameCode !== null) {
          const key = `${gameCode}|${r.value}`;
          const prev = seen.get(key);
          if (prev !== undefined) fail("time", `Trùng giờ ${r.value} (cùng game) với dòng ${prev}`);
          else seen.set(key, rowNo);
        }
      }
    }
    const percent = (k: "analysis" | "boss", to: "analysis_percent" | "focus_boss_percent") => {
      if (raw[k] === "") { data[to] = null; return; }
      const r = parsePercent(raw[k], fishShootingColumnLabel(k));
      if (!r.ok) fail(k, r.reason); else data[to] = r.value;
    };
    const text = (k: "fluctuations" | "circle" | "bullet" | "focus", to: "fluctuations" | "circle_est_text" | "bullet_level_text" | "focus_level_text") => {
      if (raw[k] === "") { data[to] = null; return; }
      const r = parseFreeText(raw[k], fishShootingColumnLabel(k), FISH_SHOOTING_TEXT_MAX);
      if (!r.ok) fail(k, r.reason); else data[to] = r.value;
    };
    percent("analysis", "analysis_percent");
    text("fluctuations", "fluctuations");
    text("circle", "circle_est_text");
    text("bullet", "bullet_level_text");
    text("focus", "focus_level_text");
    percent("boss", "focus_boss_percent");

    const valid = rowIssues.length === 0;
    out.issues.push(...rowIssues);
    if (valid) out.rows.push({ row: rowNo, data: data as FishShootingRow });
    out.preview.push({ row: rowNo, cells: raw, data: valid ? (data as FishShootingRow) : null, issues: rowIssues });
  }
  if (dataRows === 0) out.issues.push({ row: null, column: null, reason: "File không có dòng dữ liệu" });
  return out;
}
