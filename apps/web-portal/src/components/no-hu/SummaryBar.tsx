import { useI18n } from "@/src/i18n/provider";
import { Bone } from "./Bone";
import { GOLD_TEXT } from "./text";
import { cn } from "@/src/lib/cn";
import { NeonPanel } from "./NeonPanel";
import { Rich } from "./Rich";

export type Level = "high" | "mid" | "low" | "idle";

const Chevrons = ({ flip }: { flip?: boolean }) => (
  <span className={cn("hidden shrink-0 gap-0.5 text-neon drop-shadow-[0_0_6px_rgba(255,30,66,0.9)] sm:flex", flip && "rotate-180")} aria-hidden="true">
    {[0, 1, 2].map((i) => (
      <svg key={i} viewBox="0 0 12 24" className="h-7 w-3 animate-arrow-chase" style={{ animationDelay: `${i * 140}ms` }}><path d="M10 3 3 12l7 9" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
    ))}
  </span>
);

/** Dải "TỔNG KẾT NHANH" cuối trang. Câu kết luận suy từ khả năng nổ hũ ⇒ skeleton khi `loading`; chưa phân tích thì ẩn. */
export function SummaryBar({ level, loading }: { level: Level | null; loading: boolean }) {
  const { t } = useI18n();
  if (!loading && (level === null || level === "idle")) return null;
  const key = `noHu.summary${level === "mid" ? "Mid" : level === "low" ? "Low" : "High"}` as "noHu.summaryHigh";
  return (
    <NeonPanel cut={14} className="animate-slide-in-right" style={{ animationDelay: "420ms" }} bodyClassName="flex items-center justify-center gap-3 px-4 py-3 sm:gap-5 sm:px-8">
      <Chevrons />
      <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0 text-gold-light drop-shadow-[0_0_6px_rgba(251,191,36,0.8)]" aria-hidden="true"><path d="m12 2 3 6.5 7 .9-5.2 4.8 1.4 7-6.2-3.5L5.8 21l1.4-7L2 9.4l7-.9z" fill="currentColor" /></svg>
      <span className={cn("shrink-0 font-display text-xs font-black uppercase tracking-wide sm:text-sm", GOLD_TEXT)}>{t("noHu.summaryTitle")}</span>
      <span className="hidden h-5 w-px shrink-0 bg-neon/50 sm:block" />
      {loading ? <Bone className="h-4 w-48 sm:w-72" /> : <p className="min-w-0 text-xs text-white sm:text-sm"><Rich text={t(key)} hlClassName="text-gold-light" /></p>}
      <Chevrons flip />
    </NeonPanel>
  );
}
