"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/src/i18n/provider";
import { useReducedMotion } from "@/src/hooks/use-reduced-motion";
import { Bone } from "./Bone";

// Ảnh khung = debug/progress_frame.jpeg đã tách nền đen thành PNG trong suốt (flood-fill từ mép). Chỉ giữ con số phần trăm (không có thanh / cung tiến trình).
const DURATION_MS = 2000;

/** Khung vòng tròn "KHẢ NĂNG NỔ HŨ": con số chạy 0 → percent trong lòng khung. `loading` ⇒ số là skeleton (nhãn giữ nguyên). */
export function RingGauge({ percent, loading = false, className }: { percent: number; loading?: boolean; className?: string }) {
  const { t } = useI18n();
  const reduced = useReducedMotion();
  const [p, setP] = useState(0);

  useEffect(() => {
    if (loading) { setP(0); return; }
    if (reduced) { setP(percent); return; }
    let raf = 0, start: number | null = null;
    const step = (ts: number) => {
      start ??= ts;
      const k = Math.min((ts - start) / DURATION_MS, 1);
      setP((1 - Math.pow(1 - k, 3)) * percent);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [percent, loading, reduced]);

  return (
    <div className={`relative aspect-[1024/935] w-full ${className ?? ""}`} role="img" aria-label={loading ? t("noHu.loading") : `${Math.round(percent)}%`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/no-hu/progress-frame.png" alt="" aria-hidden="true" draggable={false} className="absolute inset-0 h-full w-full select-none object-contain" />
      <div className="pointer-events-none absolute left-1/2 top-[44%] flex -translate-x-1/2 -translate-y-1/2 select-none flex-col items-center text-center">
        {loading ? <Bone className="h-8 w-20 sm:h-10 sm:w-24" /> : (
          <span className="font-display text-[34px] font-black leading-none tracking-tight text-white drop-shadow-[0_0_12px_rgba(255,255,255,0.65)] sm:text-[44px]">{Math.round(p)}<span className="text-[0.6em]">%</span></span>
        )}
        <span className="mt-1 text-[9px] font-bold uppercase tracking-wider text-gray-200 sm:text-[11px]">{t("noHu.chance")}</span>
        <span className="font-display text-xs font-black uppercase tracking-widest text-gold-light sm:text-base" style={{ textShadow: "0 0 10px rgba(255,200,50,0.7)" }}>{t("noHu.jackpot")}</span>
      </div>
    </div>
  );
}
