import type { ReactNode } from "react";
import { cn } from "@/src/lib/cn";
import { GOLD_TEXT, GREEN_TEXT } from "./text";

/** Hàng "icon · nhãn · giá trị": ô tối viền đỏ phát sáng (theo thiết kế). Giá trị dài tự xuống dòng (không tràn khung). */
export function StatRow({ icon, label, children, tone = "gold" }: { icon: ReactNode; label: string; children: ReactNode; tone?: "gold" | "ai" }) {
  return (
    <div className="flex min-h-[3.5rem] items-center gap-3 rounded-2xl border border-neon/70 bg-gradient-to-b from-black to-[#17040b] px-3 py-1.5 shadow-[0_0_10px_rgba(255,30,66,0.45),inset_0_0_12px_rgba(255,30,66,0.2)]">
      <span className="grid h-8 w-8 shrink-0 place-items-center text-yellow-300 drop-shadow-[0_0_6px_rgba(250,204,21,0.6)]" aria-hidden="true">{icon}</span>
      <span className="min-w-0 shrink-0 basis-[38%] font-display text-sm font-semibold text-white sm:basis-[40%] sm:text-base">{label}</span>
      <span className={cn("ml-auto flex min-w-0 flex-1 items-center justify-end gap-2 break-words text-right font-display text-lg font-extrabold sm:text-2xl", tone === "ai" ? GREEN_TEXT : GOLD_TEXT)}>{children}</span>
    </div>
  );
}

/** 4 cột tín hiệu (vàng, cột cao dần); level 1..4 sáng, còn lại mờ. */
export function SignalBars({ level }: { level: number }) {
  return (
    <span className="flex h-7 items-end gap-1" aria-hidden="true">
      {[1, 2, 3, 4].map((i) => <span key={i} style={{ height: `${25 * i}%` }} className={cn("w-2 rounded-sm", i <= level ? "bg-gradient-to-t from-amber-500 to-yellow-200 shadow-[0_0_6px_rgba(250,204,21,0.6)]" : "bg-wire")} />)}
    </span>
  );
}
