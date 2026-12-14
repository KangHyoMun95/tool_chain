import type { ReactNode } from "react";
import { cn } from "@/src/lib/cn";
import { GOLD_TEXT } from "./text";

const ICONS = {
  scan: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="2.5" fill="currentColor" /><path d="M12 1.5v5M12 17.5v5M1.5 12h5M17.5 12h5" /></>,
  clipboard: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4h6v3H9zM8.5 12h7M8.5 16h5" /></>,
  target: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><circle cx="12" cy="12" r="1" fill="currentColor" /><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4" /></>,
} as const;

/** Tiêu đề nằm trong dải đỏ phía trên khung panel: icon + chữ (gold = chữ vàng như thẻ "Đề xuất mục tiêu"). */
export function PanelTitle({ children, className = "", icon, gold = false }: { children: ReactNode; className?: string; icon: keyof typeof ICONS; gold?: boolean }): ReactNode {
  return (
    <h2 className={cn("absolute inset-x-0 flex h-[52px] items-center justify-center gap-2.5 px-8", className)}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("h-6 w-6 shrink-0 drop-shadow-[0_0_5px_rgba(255,30,66,0.9)]", gold ? "text-red-300" : "text-white")}>{ICONS[icon]}</svg>
      <span className={cn("min-w-0 truncate font-display text-sm font-extrabold uppercase tracking-wide sm:text-lg", gold ? GOLD_TEXT : "text-white drop-shadow-[0_0_6px_rgba(255,30,66,0.9)]")}>{children}</span>
    </h2>
  );
}
