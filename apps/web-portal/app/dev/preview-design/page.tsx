import { Suspense } from "react";
import { notFound } from "next/navigation";
import { FishingPreviewView } from "@/src/components/fishing-preview/FishingPreviewView";

// Trang thử giao diện (dữ liệu giả, chưa nối API). Chỉ có ở dev: production trả 404. Không nằm trong menu, không cần đăng nhập.
export default function PreviewDesignPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Suspense><FishingPreviewView /></Suspense>;
}
