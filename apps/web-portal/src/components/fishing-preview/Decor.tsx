import { cn } from "@/src/lib/cn";

const BASE = "/images/dev-preview";

/** Ảnh minh họa cắt riêng (PNG trong suốt, lấy từ debug/image_assets). Chỉ để trang thử. */
export function Decor({ name, className, alt = "" }: { name: string; className?: string; alt?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`${BASE}/${name}.png`} alt={alt} aria-hidden={alt === ""} draggable={false} className={cn("pointer-events-none select-none object-contain", className)} />;
}

/** Tâm ngắm (SVG): vòng đôi, vạch ngắm vượt ra ngoài vòng, tâm đặc sáng; glow đỏ theo theme. */
export function Reticle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={cn("text-neon drop-shadow-[0_0_10px_rgba(255,30,66,0.95)]", className)} fill="none" stroke="currentColor" strokeLinecap="round">
      <circle cx="50" cy="50" r="30" strokeWidth="4" />
      <circle cx="50" cy="50" r="21" strokeWidth="1.5" strokeOpacity="0.7" />
      <path d="M50 2v30M50 68v30M2 50h30M68 50h30" strokeWidth="4" />
      <circle cx="50" cy="50" r="7" fill="currentColor" stroke="#fff" strokeWidth="1.5" />
    </svg>
  );
}
