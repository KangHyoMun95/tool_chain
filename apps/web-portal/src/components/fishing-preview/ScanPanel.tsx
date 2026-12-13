"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/src/i18n/provider";
import { Radar } from "@/src/components/ui/Radar";
import type { ScanState } from "@/app/dev/preview-design/mock-data";
import { Decor } from "./Decor";
import { PANEL_SCAN } from "./frames";
import { PanelTitle } from "./PanelTitle";
import { ScanProgress } from "./ScanProgress";
import { StartButton } from "./StartButton";

const MOCK_SCAN_MS = 3200;   // giả lập thời gian quét sau khi bấm nút (chỉ trang thử)

/** Thẻ "QUÉT & PHÂN TÍCH DỮ LIỆU": radar + cá + trạng thái + thanh tiến trình (khung = ảnh panel cắt riêng). */
export function ScanPanel({ scan, loading = false }: { scan: ScanState; loading?: boolean }) {
  const { t } = useI18n();
  // Chưa có dữ liệu (idle): hiện nút tròn vàng, bấm mới hiện radar + cá và chạy thanh tiến trình giả 0 → 100%.
  const [started, setStarted] = useState(false);
  const [fake, setFake] = useState(0);
  useEffect(() => {
    if (!started) return;
    const t0 = Date.now();
    const id = setInterval(() => {
      const p = Math.min(100, Math.round(((Date.now() - t0) / MOCK_SCAN_MS) * 100));
      setFake(p);
      if (p >= 100) clearInterval(id);
    }, 80);
    return () => clearInterval(id);
  }, [started]);

  const waiting = scan.status === "idle" && !started;
  const status = scan.status === "idle" ? (fake >= 100 ? "done" : "scanning") : scan.status;
  const label = status === "scanning" ? t("fishingPreview.scanning") : t("fishingPreview.scanDone");
  const percent = scan.status === "scanning" ? scan.percent : scan.status === "done" ? 100 : fake;
  return (
    <section className="relative flex min-h-[360px] animate-slide-in-right flex-col justify-between gap-2 p-1 sm:p-2" style={{ ...PANEL_SCAN, animationDelay: "140ms" }}>
      <PanelTitle icon="scan" className="-top-[46px]">{t("fishingPreview.scanTitle")}</PanelTitle>
      {waiting ? (
        <div className="flex flex-1 items-center justify-center"><StartButton onClick={() => setStarted(true)} /></div>
      ) : (
        <>
          {/* Cá nằm DƯỚI radar: bỏ nền đặc của vòng ngoài radar (ghi đè fill bằng CSS) để thấy cá xuyên qua lưới và tia quét. */}
          <div className="relative mx-auto grid place-items-center">
            <Decor name="radar-fish" className="absolute h-[72px] w-auto sm:h-24" />
            <div className="relative [&_svg>circle:first-of-type]:!fill-transparent">
              <Radar size={190} />
              {/* Vòng ngắm dày có khe + vạch ngắm như thiết kế (phủ lên radar). */}
              <svg viewBox="0 0 100 100" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" fill="none" strokeLinecap="round">
                <circle cx="50" cy="50" r="41" stroke="#ff1e42" strokeWidth="4.5" strokeDasharray="58 8 58 8 58 8 58 8" strokeDashoffset="29" className="drop-shadow-[0_0_5px_rgba(255,30,66,0.9)]" />
                <circle cx="50" cy="50" r="46.5" stroke="#ff1e42" strokeOpacity="0.35" strokeWidth="1" />
                <path d="M50 3v14M50 83v14M3 50h14M83 50h14" stroke="#ffd9de" strokeWidth="1.6" />
                <path d="M24 50h12M64 50h12" stroke="#ffd9de" strokeWidth="1.4" />
              </svg>
            </div>
          </div>
          <p className="text-center font-display text-sm font-bold uppercase tracking-wide text-white">{label}</p>
          <ScanProgress percent={percent} loading={loading} />
        </>
      )}
    </section>
  );
}
