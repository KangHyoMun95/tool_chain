"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { FISH_SHOOTING_LOBBY_ID } from "@toolhackchain/shared";
import { useApi } from "@/src/hooks/use-api";
import { getCategory } from "@/src/lib/api/catalog";
import { PageBannerSkeleton } from "./catalog/Skeletons";
import { ErrorState } from "./DataStates";
import { NotFoundView } from "./NotFoundView";
import { AppShell } from "./shell/AppShell";
import { FishShootingDetail } from "./fish-shooting/FishShootingDetail";

/**
 * Trang chi tiết riêng của lobby BẮN CÁ (không có danh sách stream): category → thẳng vào đây.
 * Nhận diện bằng FISH_SHOOTING_LOBBY_ID (không so tên). Nội dung: `fish-shooting/FishShootingDetail` (dữ liệu hiện là giả, API chưa làm).
 */
export function FishShootingCategoryView({ categoryId }: { categoryId: string }) {
  const router = useRouter();
  const category = useApi(() => getCategory(categoryId), [categoryId]);

  // Category của lobby khác không có trang này: đưa về trang danh sách bàn như cũ.
  const otherLobby = category.status === "success" && category.data.lobbyId !== FISH_SHOOTING_LOBBY_ID;
  useEffect(() => {
    if (otherLobby) router.replace(`/categories/${categoryId}`);
  }, [otherLobby, categoryId, router]);

  let body;
  if (category.status === "loading" || otherLobby) body = <PageBannerSkeleton />;
  else if (category.status === "error") {
    body = category.error.status === 404 || category.error.status === 400
      ? <NotFoundView />
      : <ErrorState error={category.error} onRetry={category.reload} />;
  } else {
    body = <FishShootingDetail category={category.data} />;
  }

  return <AppShell>{body}</AppShell>;
}
