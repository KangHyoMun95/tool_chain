"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "@/src/hooks/use-reduced-motion";
import { useI18n } from "@/src/i18n/provider";
import type { TargetSuggestion } from "@/app/dev/preview-design/mock-data";
import { cn } from "@/src/lib/cn";
import { Decor, Reticle } from "./Decor";
import { SkewBar } from "./SkewBar";
import { Bone } from "./Skeleton";
import { PANEL_TARGET } from "./frames";
import { GOLD_TEXT, SILVER_TEXT } from "./text";
import { PanelTitle } from "./PanelTitle";

/** Thẻ "ĐỀ XUẤT MỤC TIÊU" (khung vàng = ảnh panel cắt riêng): cá Boss + tên + tỷ lệ nổ + tâm ngắm. target = null ⇒ trạng thái rỗng. */
const delay = (ms: number) => ({ animationDelay: `${ms}ms` });

/** Số % đếm từ 0 đến giá trị thật sau khi các ô vào xong (bật "giảm chuyển động" ⇒ hiện thẳng giá trị). */
function useCountUp(to: number, startMs: number, durMs: number, enabled: boolean): number {
  const reduced = useReducedMotion();
  const [v, setV] = useState(reduced ? to : 0);
  useEffect(() => {
    if (reduced) { setV(to); return; }
    if (!enabled) { setV(0); return; }
    let raf = 0;
    const t0 = performance.now() + startMs;
    const tick = (now: number) => {
      const k = Math.max(0, Math.min(1, (now - t0) / durMs));
      setV(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, startMs, durMs, reduced, enabled]);
  return v;
}

export function TargetSuggestionCard({ target, loading = false }: { target: TargetSuggestion | null; loading?: boolean }) {
  const { t } = useI18n();
  const shown = useCountUp(target?.hitRate ?? 0, 1000, 900, !loading);
  return (
    <section className="relative animate-slide-in-right p-1 sm:p-2" style={{ ...PANEL_TARGET, animationDelay: "420ms" }}>
      <PanelTitle icon="target" gold className="-top-[52px] h-[58px]">{t("fishingPreview.targetTitle")}</PanelTitle>
      {!loading && !target ? (
        <p className="py-6 text-center text-sm text-slate-hud">{t("fishingPreview.emptyDesc")}</p>
      ) : (
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:gap-4">
          <div className="animate-slide-in-right shrink-0" style={delay(560)}><Decor name="boss" className="h-28 w-auto animate-fish-float drop-shadow-[0_0_14px_rgba(251,191,36,0.45)] sm:h-36" /></div>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5 self-stretch">
            <SkewBar className="animate-slide-in-right px-3 py-1.5 sm:py-2" style={delay(660)}>
              <p className="line-clamp-2 break-words text-center font-display text-base font-extrabold sm:text-2xl" title={target ? `${t("fishingPreview.shootNow")} ${target.name}` : undefined}>
                <span className={SILVER_TEXT}>{t("fishingPreview.shootNow")}</span> {loading || !target ? <Bone className="h-5 w-28 align-middle sm:h-7 sm:w-40" /> : <span className={GOLD_TEXT}>{target.name}</span>}
              </p>
            </SkewBar>
            <div className="flex items-center gap-2 sm:gap-3">
              <Decor name="arrows" className="hidden h-6 w-auto shrink-0 animate-arrow-chase sm:block" />
              <SkewBar className="animate-slide-in-right px-3 py-1 sm:py-1.5" style={delay(780)}>
                <p className="flex items-center justify-center gap-3 font-display text-sm font-bold sm:text-lg"><span className={SILVER_TEXT}>
                  {t("fishingPreview.hitRate")}</span>
                  {loading || !target ? <Bone className="h-6 w-16 sm:h-9 sm:w-24" /> : <span className={cn("font-display text-2xl font-black italic sm:text-4xl", target.hitRate >= 50 ? GOLD_TEXT : "text-neon-soft")}>{shown}%</span>}
                </p>
              </SkewBar>
            </div>
          </div>
          <div className="hidden shrink-0 animate-pop-in sm:block" style={delay(900)}><Reticle className="h-24 w-24 animate-reticle-lock" /></div>
        </div>
      )}
    </section>
  );
}
