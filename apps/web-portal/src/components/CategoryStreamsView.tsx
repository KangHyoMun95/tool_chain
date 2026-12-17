"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FISH_SHOOTING_LOBBY_ID, NO_HU_LOBBY_ID } from "@toolhackchain/shared";
import { useApi } from "@/src/hooks/use-api";
import { useI18n } from "@/src/i18n/provider";
import { getCategory, listStreams } from "@/src/lib/api/catalog";
import { getMe } from "@/src/lib/api/me";
import { fetchCategoryStreamStats } from "@/src/lib/api/predictions";
import { INSUFFICIENT_NOTICE } from "@/src/lib/notice";
import { PageBanner } from "./catalog/PageBanner";
import { PageBannerSkeleton, StreamGridSkeleton } from "./catalog/Skeletons";
import { StreamCard } from "./catalog/StreamCard";
import { EmptyState, ErrorState, NoticeBanner } from "./DataStates";
import { NotFoundView } from "./NotFoundView";
import { AppShell } from "./shell/AppShell";

export function CategoryStreamsView({ categoryId }: { categoryId: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const category = useApi(() => getCategory(categoryId), [categoryId]);
  // Category của lobby NỔ HŨ không có bàn: link /categories/:id gõ tay cũng đưa sang trang chi tiết riêng.
  const noHu = category.status === "success" && category.data.lobbyId === NO_HU_LOBBY_ID;
  useEffect(() => {
    if (noHu) router.replace(`/no-hu/${categoryId}`);
  }, [noHu, categoryId, router]);
  // Tương tự cho lobby BẮN CÁ (không có bàn).
  const fishShooting = category.status === "success" && category.data.lobbyId === FISH_SHOOTING_LOBBY_ID;
  useEffect(() => {
    if (fishShooting) router.replace(`/ban-ca/${categoryId}`);
  }, [fishShooting, categoryId, router]);
  const streams = useApi(() => listStreams(categoryId), [categoryId]);
  const stats = useApi(() => fetchCategoryStreamStats(categoryId), [categoryId]);
  const me = useApi(getMe, []);
  // Chưa tải xong /me thì không khóa (API vẫn chặn 402 ở trang chi tiết).
  const canParticipate = me.status === "success" ? me.data.canParticipate : true;

  // ?notice=insufficient_balance: vừa bị đưa về từ trang chi tiết vì hết điểm. Đọc một lần rồi bỏ khỏi URL.
  const [notice, setNotice] = useState(false);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("notice") !== INSUFFICIENT_NOTICE) return;
    setNotice(true);
    url.searchParams.delete("notice");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, []);

  // Bàn hiện ngay khi có danh sách; số liệu AI về sau (khung chờ trong lúc đó, lỗi thì hiện "—"), lúc đó mới xếp lại.
  // Xếp theo "tỷ lệ tốt gần đây" (win_rate), cao → thấp; bàn chưa có tỷ lệ xuống cuối; hòa thì nhiều ván hơn trước, rồi theo tên.
  const sorted = useMemo(() => {
    if (streams.status !== "success") return [];
    const byId = new Map(stats.status === "success" ? stats.data.map((s) => [s.stream_id, s]) : []);
    return streams.data
      .map((stream) => ({ stream, stats: byId.get(stream.id) }))
      .sort((a, b) => {
        const ra = a.stats?.win_rate ?? -1, rb = b.stats?.win_rate ?? -1;
        if (ra !== rb) return rb - ra;
        const na = (a.stats?.wins ?? 0) + (a.stats?.losses ?? 0), nb = (b.stats?.wins ?? 0) + (b.stats?.losses ?? 0);
        if (na !== nb) return nb - na;
        return a.stream.name.localeCompare(b.stream.name);
      });
  }, [streams, stats]);

  let body;
  if (category.status === "loading" || noHu || fishShooting) body = <><PageBannerSkeleton /><StreamGridSkeleton /></>;
  else if (category.status === "error") {
    body = category.error.status === 404 || category.error.status === 400
      ? <NotFoundView />
      : <ErrorState error={category.error} onRetry={category.reload} />;
  } else {
    body = (
      <>
        <img src="/images/category-streams/background.jpeg" alt="" aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 h-full w-full select-none object-fill" />
        {/* Quay lại trang lobby chứa category này */}
        <PageBanner title={category.data.name} backHref={`/lobbies/${category.data.lobbyId}`} />
        {notice && <NoticeBanner message={t("billing.kickedOut")} onClose={() => setNotice(false)} />}
        {streams.status === "loading" && <StreamGridSkeleton />}
        {streams.status === "error" && <ErrorState error={streams.error} onRetry={streams.reload} />}
        {streams.status === "success" &&
          (streams.data.length === 0 ? (
            <EmptyState message={t("streams.empty")} />
          ) : (
            <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {sorted.map(({ stream, stats: s }, i) => (
                <StreamCard key={stream.id} stream={stream} stats={s} statsLoading={stats.status === "loading"} index={i} canParticipate={canParticipate} />
              ))}
            </section>
          ))}
      </>
    );
  }

  return <AppShell>{body}</AppShell>;
}
