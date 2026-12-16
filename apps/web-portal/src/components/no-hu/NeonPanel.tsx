import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/src/lib/cn";

/** Đa giác khung vát 4 góc (45°). */
const chamfer = (c: number) => `polygon(${c}px 0, calc(100% - ${c}px) 0, 100% ${c}px, 100% calc(100% - ${c}px), calc(100% - ${c}px) 100%, ${c}px 100%, 0 calc(100% - ${c}px), 0 ${c}px)`;
const TAB_CLIP = "polygon(0 0, 100% 0, calc(100% - 20px) 100%, 20px 100%)";

type Props = {
  children: ReactNode;
  /** Tiêu đề nằm trong tab đỏ ở mép trên (bỏ trống = khung không có tab). */
  title?: ReactNode;
  icon?: ReactNode;
  className?: string;
  bodyClassName?: string;
  style?: CSSProperties;
  cut?: number;
};

/**
 * Khung panel của thiết kế: viền đỏ neon, 4 góc vát, nền tối; viền vẽ bằng 2 lớp clip-path (không cần ảnh khung) nên co giãn tự do.
 * Glow lấy bằng `drop-shadow` ở lớp ngoài (bám theo hình đã vát).
 */
export function NeonPanel({ children, title, icon, className, bodyClassName, style, cut = 18 }: Props) {
  return (
    <section className={cn("relative drop-shadow-[0_0_9px_rgba(255,30,66,0.55)]", className)} style={style}>
      <div className="h-full bg-gradient-to-br from-red-400 via-neon to-red-800 p-[2px]" style={{ clipPath: chamfer(cut) }}>
        <div className={cn("h-full bg-[linear-gradient(135deg,rgba(40,4,10,0.94),rgba(10,1,3,0.96))]", !!title && "pt-11", bodyClassName)} style={{ clipPath: chamfer(cut - 1) }}>
          {children}
        </div>
      </div>
      {!!title && (
        <h2 className="absolute left-[22px] top-[2px] z-10 flex h-9 max-w-[calc(100%-44px)] items-center gap-2 bg-gradient-to-r from-red-800 via-red-600 to-red-800 px-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]" style={{ clipPath: TAB_CLIP }}>
          {icon && <span className="text-white drop-shadow-[0_0_5px_rgba(255,30,66,0.9)]" aria-hidden="true">{icon}</span>}
          <span className="min-w-0 truncate font-display text-xs font-extrabold uppercase tracking-wide text-white sm:text-sm">{title}</span>
        </h2>
      )}
    </section>
  );
}
