import type { CSSProperties } from "react";

// Khung 9 mảnh (border-image) từ ảnh panel / thanh cắt riêng: góc giữ nguyên, cạnh giữa co giãn nên dùng được ở mọi kích thước.
// slice = số px của ẢNH GỐC giữ làm góc / cạnh; width = bề dày hiển thị (≈ 0.55-0.6 lần slice).
const BASE = "/images/dev-preview";

function frame(file: string, slice: [number, number, number, number], width: [number, number, number, number]): CSSProperties {
  return {
    borderStyle: "solid",
    borderWidth: width.map((n) => `${n}px`).join(" "),
    borderImage: `url(${BASE}/${file}.png) ${slice.join(" ")} fill / ${width.map((n) => `${n}px`).join(" ")} stretch`,
  };
}

/** Thẻ quét / phân tích: tiêu đề nằm trong dải đỏ phía trên (cao = width[0]). */
export const PANEL_SCAN = frame("panel-scan", [95, 45, 50, 45], [52, 26, 28, 26]);
export const PANEL_ANALYSIS = frame("panel-analysis", [95, 45, 50, 45], [52, 26, 28, 26]);
/** Thẻ đề xuất (viền vàng): tiêu đề nằm trong tab đỏ giữa phía trên. */
export const PANEL_TARGET = frame("panel-target", [95, 60, 50, 60], [58, 36, 30, 36]);

export const PAGE_BG: CSSProperties = { backgroundColor: "#050507" };
