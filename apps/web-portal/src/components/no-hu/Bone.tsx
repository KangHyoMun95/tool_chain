import { cn } from "@/src/lib/cn";

/** Khung chờ cho MỘT giá trị cần API (nhãn / icon quanh nó giữ nguyên). Cùng kiểu skeleton của portal: `animate-pulse` + nền trắng mờ. */
export function Bone({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("inline-block animate-pulse rounded bg-white/20", className)} />;
}
