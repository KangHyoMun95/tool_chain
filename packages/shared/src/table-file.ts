// packages/shared/src/table-file.ts
// Đọc file bảng tính (xlsx, xls, csv, ...) thành bảng text của sheet đầu tiên. Phụ thuộc SheetJS (`xlsx` 0.20.3, tarball ở vendor/), nên TÁCH RIÊNG khỏi index:
// import qua subpath `@toolhackchain/shared/table-file` để nơi không đọc file không bị kéo thư viện vào bundle. Dùng chung cho các bảng import (hiện: BẮN CÁ).
import * as XLSX from "xlsx";

export const TABLE_MAX_FILE_BYTES = 5 * 1024 * 1024;
export const TABLE_MAX_HEADER_ROW = 1000;

export type TableRead = { ok: true; table: string[][]; headerRow: number } | { ok: false; reason: string };

/**
 * Đọc `data` thành bảng text; `table[0]` là dòng header (dòng số `headerRow` của sheet, 1 = dòng đầu như Excel; các dòng phía trên bị BỎ QUA).
 * Lỗi đọc file ⇒ `{ ok: false, reason }` (không ném). Ô Excel đọc theo chuỗi ĐÃ ĐỊNH DẠNG (ô "80%" ra "80%"); csv giữ nguyên chuỗi gốc (UTF-8, tự nhận , hoặc ;).
 */
export function readTableFile(data: ArrayBuffer | Uint8Array, headerRow = 1): TableRead {
  if (!Number.isInteger(headerRow) || headerRow < 1 || headerRow > TABLE_MAX_HEADER_ROW) {
    return { ok: false, reason: `Dòng header phải là số nguyên từ 1 đến ${TABLE_MAX_HEADER_ROW}` };
  }
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (bytes.byteLength === 0) return { ok: false, reason: "File trống" };
  if (bytes.byteLength > TABLE_MAX_FILE_BYTES) return { ok: false, reason: `File quá lớn (tối đa ${TABLE_MAX_FILE_BYTES / 1024 / 1024}MB)` };
  try {
    const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b; // xlsx, xlsm, ods... (PK)
    const isOle = bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0; // xls (OLE2)
    let wb: XLSX.WorkBook;
    if (isZip || isOle) wb = XLSX.read(bytes, { type: "array", cellDates: false });
    else wb = XLSX.read(new TextDecoder("utf-8").decode(bytes), { type: "string", raw: true });   // csv / văn bản: giữ mọi ô là chuỗi gốc
    const name = wb.SheetNames[0];
    const ws = name ? wb.Sheets[name] : undefined;
    if (!ws || !ws["!ref"]) return { ok: false, reason: "File không có dữ liệu" };
    const firstRow = XLSX.utils.decode_range(ws["!ref"]).s.r + 1; // sheet có thể bắt đầu ở dòng > 1
    const table = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: false, blankrows: true, defval: "" }).map((r) => r.map((c) => String(c ?? "")));
    const at = headerRow - firstRow;
    if (at < 0 || at >= table.length || table[at].every((c) => c.trim() === "")) {
      return { ok: false, reason: `Dòng ${headerRow} không có nội dung nên không phải dòng header` };
    }
    return { ok: true, table: table.slice(at), headerRow };
  } catch (e) {
    return { ok: false, reason: `Không đọc được file: ${e instanceof Error ? e.message : String(e)}` };
  }
}
