"use client";

import { useI18n } from "@/src/i18n/provider";

/** Nút tròn vàng "BẮT ĐẦU PHÂN TÍCH" — cùng kiểu nút của trang NỔ HŨ (`LuckyAnalyzePanel`), chép phần giao diện để không đụng component thật. */
export function StartButton({ onClick }: { onClick: () => void }) {
  const { t } = useI18n();
  return (
    <div className="relative flex shrink-0 flex-col items-center justify-center self-center py-3">
      <span className="pointer-events-none absolute h-52 w-52 animate-spin rounded-full border border-dashed border-gold-light/50 shadow-[0_0_20px_rgba(245,158,11,0.35)] sm:h-56 sm:w-56" style={{ animationDuration: "22s" }} />
      <span className="pointer-events-none absolute h-44 w-44 animate-lucky-shockwave rounded-full border-2 border-gold-light/70 sm:h-48 sm:w-48" />
      <span className="pointer-events-none absolute h-44 w-44 animate-lucky-shockwave rounded-full border-2 border-gold-light/50 sm:h-48 sm:w-48" style={{ animationDelay: "0.15s" }} />
      <button
        type="button"
        onClick={onClick}
        className="group relative flex h-44 w-44 cursor-pointer select-none animate-lucky-btn-click flex-col items-center justify-center rounded-full border-[3px] border-gold-light p-3 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-light sm:h-48 sm:w-48"
        style={{
          background: "radial-gradient(circle at 35% 30%, rgb(120,53,15) 0%, rgb(69,26,3) 50%, rgb(20,10,2) 100%)",
          boxShadow: "0 0 25px rgba(245,158,11,0.8), inset 0 2px 5px rgba(254,240,138,0.6), inset 0 -6px 12px rgba(0,0,0,0.85), inset 0 0 22px rgba(217,119,6,0.45)",
        }}
      >
        <span className="pointer-events-none absolute inset-2 rounded-full border border-gold-light/40 bg-gradient-to-b from-white/15 to-transparent" />
        <span className="pointer-events-none absolute inset-3.5 rounded-full border border-gold/50" />
        <span className="relative z-10 mb-1.5 flex h-14 w-14 items-center justify-center rounded-full border border-gold-light/80 bg-gradient-to-b from-gold-light/30 to-amber-950/80 shadow-[0_0_18px_rgba(245,158,11,0.8)] sm:h-16 sm:w-16">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="h-7 w-7 animate-pulse text-amber-200 drop-shadow-[0_0_10px_rgba(254,240,138,0.95)] sm:h-8 sm:w-8" aria-hidden="true"><path d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
        </span>
        <span className="relative z-10 flex flex-col items-center text-center leading-tight">
          <span className="font-display text-xs font-black uppercase tracking-widest text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.85)] sm:text-sm">{t("fishShooting.analyzeStart")}</span>
          <span className="font-display text-xs font-black uppercase tracking-wider text-gold-light sm:text-sm">{t("fishShooting.analyzeLabel")}</span>
          <span className="mt-1 flex items-center gap-1 rounded-full border border-gold/50 bg-amber-950/70 px-2 py-0.5 font-mono text-[9px] uppercase tracking-widest text-gold-light">
            <span className="h-1.5 w-1.5 animate-ping rounded-full bg-gold-light" />{t("fishShooting.ready")}
          </span>
        </span>
      </button>
    </div>
  );
}
