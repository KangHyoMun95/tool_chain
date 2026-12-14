"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "@/src/hooks/use-reduced-motion";
import { useI18n } from "@/src/i18n/provider";
import { Radar } from "@/src/components/ui/Radar";
import { Decor } from "./Decor";
import { PANEL_SCAN } from "./frames";
import { PanelTitle } from "./PanelTitle";
import type { Phase } from "./phase";
import { ScanProgress } from "./ScanProgress";
import { StartButton } from "./StartButton";

const FILL_MS = 3200;   // thời gian thanh tiến trình chạy từ 0 tới `percent` khi dữ liệu vừa về

/** Thanh chạy từ 0 tới `target` (bật "giảm chuyển động" ⇒ hiện thẳng giá trị). */
function useFill(target: number, enabled: boolean): number {
  const reduced = useReducedMotion();
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!enabled) { setV(0); return; }
    if (reduced) { setV(target); return; }
    const t0 = Date.now();
    const id = setInterval(() => {
      const p = Math.min(target, Math.round((Math.min(1, (Date.now() - t0) / FILL_MS)) * target));
      setV(p);
      if (p >= target) clearInterval(id);
    }, 80);
    return () => clearInterval(id);
  }, [target, enabled, reduced]);
  return v;
}

/** Thẻ "QUÉT & PHÂN TÍCH DỮ LIỆU": nút bắt đầu (chưa trả phí) → radar + cá + trạng thái + thanh tiến trình (khung = ảnh panel cắt riêng). */
export function ScanPanel({ phase, percent, onStart, error }: { phase: Phase; percent: number | null; onStart: () => void; error: string | null }) {
  const { t } = useI18n();
  const target = percent ?? 0;
  const shown = useFill(target, phase === "ready");
  const label = phase === "ready" && shown >= target ? t("fishShooting.scanDone") : t("fishShooting.scanning");
  return (
    <section className="relative flex min-h-[360px] animate-slide-in-right flex-col justify-between gap-2 p-1 sm:p-2" style={{ ...PANEL_SCAN, animationDelay: "140ms" }}>
      <PanelTitle icon="scan" className="-top-[46px]">{t("fishShooting.scanTitle")}</PanelTitle>
      {phase === "empty" ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-1 py-8 text-center">
          <p className="font-display text-base font-bold text-white">{t("fishShooting.emptyTitle")}</p>
          <p className="text-sm text-slate-hud">{t("fishShooting.noScheduleDesc")}</p>
        </div>
      ) : phase === "locked" ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2">
          <StartButton onClick={onStart} />
          {error && <p className="text-center text-xs font-semibold text-red-300" role="alert">{error}</p>}
        </div>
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
          <ScanProgress percent={shown} loading={phase === "loading"} />
        </>
      )}
    </section>
  );
}
