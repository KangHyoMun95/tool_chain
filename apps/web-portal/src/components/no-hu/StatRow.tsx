import type { ReactNode } from "react";
import { cn } from "@/src/lib/cn";

const svg = (children: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">{children}</svg>
);
export const ICON_FLAME = svg(<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.2 1 2 2 2 0-3-.5-5 1-8z" />);
export const ICON_CYCLE = svg(<><path d="M20 11a8 8 0 0 0-14-4L4 9M4 13a8 8 0 0 0 14 4l2-2" /><path d="M4 4v5h5M20 20v-5h-5" /></>);
export const ICON_BARS = svg(<path d="M5 20V12M12 20V5M19 20V9" strokeWidth={3} />);
export const ICON_CLOCK = svg(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>);

/** Một dòng kết quả: icon vàng + nhãn (cố định) + giá trị (từ API; loading ⇒ truyền skeleton vào `children`). */
export function StatRow({ icon, label, children, className, style }: { icon: ReactNode; label: string; children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={cn("flex items-center gap-2.5 rounded-xl border border-neon/45 bg-black/55 px-3 py-2 shadow-[inset_0_0_12px_rgba(255,30,66,0.12)]", className)} style={style}>
      <span className="shrink-0 text-gold-light drop-shadow-[0_0_6px_rgba(251,191,36,0.6)]">{icon}</span>
      <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-gray-200 sm:text-xs">{label}</span>
      <span className="flex min-h-5 min-w-0 flex-1 items-center justify-end gap-1 text-right font-display text-xs font-extrabold sm:text-sm">{children}</span>
    </div>
  );
}
