"use client";

import { useI18n } from "@/src/i18n/provider";
import { cn } from "@/src/lib/cn";
import { HISTORY_ROWS } from "@/src/lib/api/no-hu";

const TICKS = [100, 75, 50, 25, 0];
const SLOTS = HISTORY_ROWS + 1;   // 15 dòng trước + dòng hiện tại
const SKELETON_HEIGHTS = [58, 74, 82, 64, 78, 69, 58, 69, 44, 56, 56, 71, 53, 86, 55, 71];

const Crown = () => (
  <svg viewBox="0 0 24 16" className="h-4 w-5 drop-shadow-[0_0_6px_rgba(251,191,36,0.9)]" aria-hidden="true"><path d="M2 14 1 4l5 4 6-7 6 7 5-4-1 10z" fill="#fbbf24" stroke="#fde68a" strokeWidth="1" strokeLinejoin="round" /></svg>
);

/**
 * Biểu đồ cột: mỗi cột là khả năng nổ hũ (confidence) của MỘT dòng lucky time ("ván"), cũ → mới; cột cuối (vàng, vương miện) là dòng hiện tại.
 * Cột hiện tại chỉ có sau khi user phân tích (`current` = null: ô nét đứt), nên không lộ số liệu chưa trả phí. Dòng chưa đủ 15 ⇒ ô trống bên trái.
 * `loading` ⇒ cột là skeleton (trục, lưới, nhãn giữ nguyên).
 */
export function TrendBars({ history, current, loading }: { history: number[]; current: number | null; loading: boolean }) {
  const { t } = useI18n();
  const bars: Array<number | null | undefined> = loading ? SKELETON_HEIGHTS : [...Array<undefined>(Math.max(0, HISTORY_ROWS - history.length)).fill(undefined), ...history.slice(-HISTORY_ROWS), current];
  const at = (i: number) => `${((i + 0.5) / SLOTS) * 100}%`;
  const label = (i: number, text: string, edge?: "left") => (
    <span key={i} className={cn("absolute top-0 whitespace-nowrap", !edge && "-translate-x-1/2")} style={{ left: edge === "left" ? 0 : at(i) }}>{text}</span>
  );

  return (
    <div className="flex flex-col px-3 pb-3 sm:px-4">
      <div className="flex gap-2">
        <div className="relative h-52 w-9 shrink-0 font-mono text-[10px] text-gray-300 sm:text-[11px]" aria-hidden="true">
          {TICKS.map((v) => <span key={v} className="absolute right-0 -translate-y-1/2" style={{ top: `${100 - v}%` }}>{v}%</span>)}
        </div>
        <div className="relative h-52 min-w-0 flex-1 border-b border-l border-neon/40">
          {TICKS.slice(0, 4).map((v) => <div key={v} className="absolute inset-x-0 border-t border-neon/20" style={{ top: `${100 - v}%` }} aria-hidden="true" />)}
          <div className="absolute inset-0 flex items-end justify-between gap-[3px] px-1 sm:gap-1.5">
            {bars.map((v, i) => {
              const last = !loading && i === SLOTS - 1;
              if (v === undefined) return <div key={i} className="h-full min-w-0 flex-1" aria-hidden="true" />;
              if (v === null) return <div key={i} className="h-full min-w-0 flex-1 rounded-t border border-dashed border-gold/40" aria-hidden="true" />;
              return (
                <div key={i} className="flex h-full min-w-0 flex-1 items-end" title={loading ? undefined : `${v}%`}>
                  <div
                    className={cn("relative w-full origin-bottom rounded-t-[3px]", loading ? "animate-pulse bg-white/15" : "animate-bar-grow", !loading && !last && "bg-gradient-to-t from-red-800 via-red-600 to-red-500 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]", last && "bg-gradient-to-t from-amber-600 via-amber-400 to-yellow-200 shadow-[0_0_14px_rgba(251,191,36,0.75)]")}
                    style={{ height: `${v}%`, animationDelay: loading ? undefined : `${i * 45}ms` }}
                  >
                    {last && <span className="absolute -top-5 left-1/2 -translate-x-1/2"><Crown /></span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="relative ml-11 mt-1.5 h-4 font-mono text-[10px] text-gray-300 sm:text-xs">
        {label(0, t("noHu.roundsAgo", { count: 15 }), "left")}
        {label(5, t("noHu.roundsAgo", { count: 10 }))}
        {label(10, t("noHu.roundsAgo", { count: 5 }))}
        <span className="absolute right-0 top-0 flex items-center gap-1 font-bold text-ai-soft"><span className="h-1.5 w-1.5 rounded-full bg-ai" />{t("noHu.now")}</span>
      </div>
    </div>
  );
}
