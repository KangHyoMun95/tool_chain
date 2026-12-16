import type { ReactNode } from "react";
import { cn } from "@/src/lib/cn";

/** Chữ có đoạn nhấn: phần nằm giữa hai dấu `|` được tô `hlClassName` (i18n không chứa HTML). */
export function Rich({ text, hlClassName }: { text: string; hlClassName: string }): ReactNode {
  return text.split("|").map((part, i) => (i % 2 === 1 ? <span key={i} className={cn("font-bold", hlClassName)}>{part}</span> : <span key={i}>{part}</span>));
}
