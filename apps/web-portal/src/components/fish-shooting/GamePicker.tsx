"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { fishShootingGameName } from "@toolhackchain/shared";
import { useApi } from "@/src/hooks/use-api";
import { listCategories, type Category } from "@/src/lib/api/catalog";
import { cn } from "@/src/lib/cn";
import { useI18n } from "@/src/i18n/provider";
import { CheckIcon } from "../icons";
import { BackLink } from "../ui/BackLink";
import { HudCard } from "../ui/HudCard";
import { Decor } from "./Decor";
import { SlugImage } from "../ui/SlugImage";
import { NextRoundCountdown } from "../no-hu/NextRoundCountdown";

/**
 * Panel chọn game (cùng kiểu NoHuDetail: HudCard + nhãn "CHỌN GAME:" + dropdown). Game = category thật của lobby BẮN CÁ (đổi game = sang `/ban-ca/<id>`); khung giờ hiện tại + đếm ngược tới khung kế tiếp.
 * Hai con cá "nhảy ra khỏi panel": đuôi nằm trong panel, đầu và thân thò ra ngoài (đặt tuyệt đối, panel KHÔNG cắt phần tràn).
 * Con cá mập ở bên phải nhảy ra khỏi panel (panel không cắt phần tràn); nút quay lại ở bên phải như NoHuDetail.
 */
export function GamePicker({ category, timePredict, nextAt, onElapsed }: { category: Category; timePredict: string | null; nextAt: number | null; onElapsed: () => void }) {
  const { t, locale } = useI18n();
  const games = useApi(() => listCategories(category.lobbyId), [category.lobbyId]);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  // Chưa tải xong danh sách: chỉ có game đang mở.
  const items = games.status === "success" ? games.data : [{ id: category.id, name: category.name }];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <HudCard className="relative z-30 mt-8 animate-slide-in-right flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 sm:py-5">
      <Decor name="shark" className="absolute -right-2 -top-7 h-[76px] w-auto -rotate-6 drop-shadow-[0_0_14px_rgba(255,30,66,0.7)] sm:-right-4 sm:-top-12 sm:h-32" />
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-gray-300">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-neon" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M10 8.5v7l5-3.5z" /></svg>
          {t("fishShooting.selectGame")}
        </span>
        <div ref={rootRef} className="relative inline-flex">
          <button type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="listbox" aria-expanded={open}
            className="flex items-center gap-2.5 rounded-xl border border-neon/40 bg-module px-2.5 py-1.5 text-xs font-semibold text-white shadow-inner transition-all hover:border-neon/80 hover:shadow-neon-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-neon-soft md:text-sm">
            <SlugImage kind="categories" name={category.name} className="h-7 w-7 shrink-0 !rounded border border-gold/40" fallbackText="text-xs" />
            <span className="font-display font-bold tracking-wide text-gold-light">{fishShootingGameName(category.name, locale)}</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("ml-1 h-4 w-4 text-slate-hud transition-transform duration-300", open && "rotate-180")}><path d="m6 9 6 6 6-6" /></svg>
          </button>
          <div role="listbox" aria-label={t("fishShooting.selectGame")}
            className={cn("absolute left-1/2 top-full z-50 mt-2 flex w-72 max-w-[80vw] -translate-x-1/2 origin-top flex-col gap-1.5 rounded-xl border border-neon/40 bg-panel/95 p-2 shadow-[0_12px_32px_rgba(0,0,0,0.85)] backdrop-blur-xl transition duration-200", open ? "scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0")}>
            {games.status === "loading" && <p className="px-2.5 py-1 text-xs text-slate-hud">{t("fishShooting.loadingGames")}</p>}
            {items.map((g) => {
              const active = g.id === category.id;
              return (
                <Link key={g.id} href={`/ban-ca/${g.id}`} role="option" aria-selected={active} onClick={() => setOpen(false)}
                  className={cn("flex items-center justify-between gap-3 rounded-lg border px-2.5 py-2 text-left transition-all", active ? "border-neon/40 bg-neon/20 shadow-neon-sm" : "border-transparent hover:border-neon/30 hover:bg-white/5")}>
                  <span className="flex items-center gap-3">
                    <SlugImage kind="categories" name={g.name} className={cn("h-8 w-8 shrink-0 !rounded-lg border", active ? "border-gold/50" : "border-wire")} fallbackText="text-xs" />
                    <span className={cn("font-display text-xs leading-tight", active ? "font-bold text-gold-light" : "font-semibold text-gray-200")}>{fishShootingGameName(g.name, locale)}</span>
                  </span>
                  {active && <CheckIcon className="h-3.5 w-3.5 shrink-0 text-ai-soft" />}
                </Link>
              );
            })}
          </div>
        </div>
        {timePredict && <span className="rounded-xl border border-gold/40 bg-module px-3 py-1.5 font-mono text-xs font-extrabold tracking-wider text-gold-light md:text-sm" aria-label={t("fishShooting.currentSlot")}>{timePredict}</span>}
        {nextAt !== null && <NextRoundCountdown nextAt={nextAt} onElapsed={onElapsed} />}
      </div>
      <div className="[&_a]:whitespace-nowrap"><BackLink href={`/lobbies/${category.lobbyId}`} label={t("nav.backToLobbies")} /></div>
    </HudCard>
  );
}
