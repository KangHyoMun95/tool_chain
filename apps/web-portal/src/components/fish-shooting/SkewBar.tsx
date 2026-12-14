"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/src/lib/cn";

/**
 * Ô hình bình hành vẽ bằng SVG (hai cạnh bên nghiêng "/", góc bo tròn) theo thiết kế ô "Bắn ngay ..." / "Tỷ lệ nổ".
 * Độ nghiêng = `slant` × chiều cao (mặc định 0.42 ≈ 23°). Đo khung bằng ResizeObserver rồi dựng lại đa giác theo px thật
 * nên cạnh nghiêng luôn đúng góc ở mọi kích thước. Gồm: nền gradient đỏ (sáng ở trên, sẫm ở dưới), lớp bóng nửa trên,
 * viền đỏ cam phát sáng và vệt sáng mảnh ở mép trên.
 */
export function SkewBar({ children, className, slant = 0.42, style }: { children: ReactNode; className?: string; slant?: number; style?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const uid = useId().replace(/:/g, "");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize({ w: el.offsetWidth, h: el.offsetHeight });   // offset* gồm cả padding
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { w, h } = size;
  const inset = 8;                                            // chừa chỗ cho nét viền dày (bo tròn) + glow
  const s = Math.min(h * slant, w / 3);                       // độ lệch ngang của cạnh bên
  const poly = `${inset + 2},${h - inset} ${inset + s},${inset} ${w - inset - 2},${inset} ${w - inset - s},${h - inset}`;
  const gloss = `${inset + s * 0.9},${inset + 3} ${w - inset - 4},${inset + 3} ${w - inset - s * 0.55},${h * 0.5} ${inset + s * 0.5},${h * 0.5}`;

  return (
    <div ref={ref} style={style} className={cn("relative w-full min-w-0 max-w-full", className)}>
      {w > 0 && (
        <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}f`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#d0121f" />
              <stop offset="0.55" stopColor="#8e0a14" />
              <stop offset="1" stopColor="#4a050c" />
            </linearGradient>
            <linearGradient id={`${uid}t`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            <filter id={`${uid}g`} x="-5%" y="-40%" width="110%" height="180%">
              <feGaussianBlur stdDeviation="2.5" result="b" />
              <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          {/* Bo góc bằng nét dày nối `round`: nét ngoài = viền sáng (có glow), nét trong = nền gradient đè lên, chừa viền ~2px. */}
          <polygon points={poly} fill="#ff3b3b" stroke="#ff3b3b" strokeWidth="14" strokeLinejoin="round" filter={`url(#${uid}g)`} />
          <polygon points={poly} fill={`url(#${uid}f)`} stroke={`url(#${uid}f)`} strokeWidth="10" strokeLinejoin="round" />
          <polygon points={gloss} fill={`url(#${uid}t)`} stroke={`url(#${uid}t)`} strokeWidth="6" strokeLinejoin="round" />
        </svg>
      )}
      <div className="relative z-10" style={{ paddingInline: s * 0.55 }}>{children}</div>
    </div>
  );
}
