// packages/shared/src/fish-shooting-file.ts
// Đọc file lịch BẮN CÁ (xlsx, xls, csv) rồi parse. Subpath `@toolhackchain/shared/fish-shooting-file` (kéo SheetJS qua `table-file`).
import { FishShootingParsed, parseFishShootingTable } from "./fish-shooting-import";
import { readTableFile } from "./table-file";

/** Đọc `data` thành bảng của sheet đầu tiên rồi `parseFishShootingTable`. Lỗi đọc file ⇒ một lỗi cả file (không ném). headerRow: số dòng chứa header, mặc định 1. */
export function readFishShootingFile(data: ArrayBuffer | Uint8Array, resolveGame?: (raw: string) => string | null, headerRow = 1): FishShootingParsed {
  const r = readTableFile(data, headerRow);
  if (!r.ok) return { rows: [], preview: [], issues: [{ row: null, column: null, reason: r.reason }] };
  return parseFishShootingTable(r.table, r.headerRow, resolveGame);
}
