import { cn } from "@/src/lib/cn";
import { Bone } from "./Skeleton";
import { GOLD_TEXT } from "./text";

/** Thanh tiến trình: viên thuốc viền đỏ, phần đầy kẻ sọc chéo có bóng; số % chữ vàng. percent 0..100. */
export function ScanProgress({ percent, className, loading = false }: { percent: number; className?: string; loading?: boolean }) {
  const p = loading ? 0 : Math.max(0, Math.min(100, percent));
  return (
    <div className={cn("flex w-full items-center gap-3", className)}>
      <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p} className="h-6 min-w-0 flex-1 overflow-hidden rounded-full border-2 border-neon/80 bg-black p-[3px] shadow-[0_0_10px_rgba(255,30,66,0.55),inset_0_0_8px_rgba(255,30,66,0.3)]">
        <div className="relative h-full overflow-hidden rounded-full transition-[width] duration-700" style={{ width: `${p}%`, backgroundImage: "repeating-linear-gradient(115deg, #ff2d4d 0 9px, #8f0a1c 9px 14px)" }}>
          <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/45 to-transparent" />
        </div>
      </div>
      {loading ? <Bone className="h-6 w-14 shrink-0" /> : <span className={cn("w-14 shrink-0 text-right font-display text-xl font-extrabold", GOLD_TEXT)}>{Math.round(p)}%</span>}
    </div>
  );
}
