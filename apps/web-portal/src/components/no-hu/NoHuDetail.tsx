"use client";

import { useRef, useState } from "react";
import { useApi } from "@/src/hooks/use-api";
import { useI18n } from "@/src/i18n/provider";
import { ApiError } from "@/src/lib/api/client";
import { fetchLuckyWindow, unlockLucky, type LuckyDetails, type LuckyWindow } from "@/src/lib/api/no-hu";
import type { Category } from "@/src/lib/api/catalog";
import { ErrorState } from "../DataStates";
import { BackLink } from "../ui/BackLink";
import { HudCard } from "../ui/HudCard";
import { AnalysisCard } from "./AnalysisCard";
import { ChartCard } from "./ChartCard";
import { GameDropdown } from "./GameDropdown";
import { NextRoundCountdown } from "./NextRoundCountdown";
import { SummaryBar, type Level } from "./SummaryBar";

const levelOf = (percent: number): Level => (percent >= 80 ? "high" : percent >= 50 ? "mid" : "low");

/** Phần phân tích của MỘT dòng lucky time: key theo dòng nên sang dòng mới thì trạng thái "đã phân tích" tự reset. */
function Board({ categoryId, win, onStale }: { categoryId: string; win: LuckyWindow; onStale: () => void }) {
  const [details, setDetails] = useState<LuckyDetails | null>(win.details);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"insufficient" | "failed" | null>(null);

  const analyze = async () => {
    if (busy || win.scheduleEmpty || !win.luckyTimeId) return;
    setBusy(true);
    setError(null);
    try {
      setDetails(await unlockLucky(categoryId, win.luckyTimeId));
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) { onStale(); return; }
      setError(e instanceof ApiError && e.status === 402 && e.code === "INSUFFICIENT_BALANCE" ? "insufficient" : "failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-[11fr_13fr]">
        <AnalysisCard details={details} loading={false} scheduleEmpty={win.scheduleEmpty} busy={busy} error={error} onStart={analyze} />
        <ChartCard history={win.history} current={details?.confidence ?? null} loading={false} scheduleEmpty={win.scheduleEmpty} />
      </div>
      <SummaryBar level={details ? levelOf(details.confidence) : null} loading={false} />
    </>
  );
}

/** Khung chờ lần tải đầu: nhãn / tiêu đề giữ nguyên, chỉ các giá trị từ API là skeleton. */
function BoardSkeleton() {
  return (
    <>
      <div aria-busy="true" className="grid grid-cols-1 gap-3.5 lg:grid-cols-[11fr_13fr]">
        <AnalysisCard details={null} loading scheduleEmpty={false} busy={false} error={null} onStart={() => undefined} />
        <ChartCard history={[]} current={null} loading scheduleEmpty={false} />
      </div>
      <SummaryBar level={null} loading />
    </>
  );
}

/**
 * Trang chi tiết category của lobby NỔ HŨ ("Nổ Hũ Predictor"). Danh sách game ở dropdown là category thật;
 * lịch lucky time, phân tích và trừ phí lấy từ API (`lib/api/no-hu.ts`), khóa theo `category.id`.
 */
export function NoHuDetail({ category }: { category: Category }) {
  const { t } = useI18n();
  const gameId = category.id;
  const win = useApi(() => fetchLuckyWindow(gameId), [gameId]);

  // Hết giờ ⇒ lấy lại dòng hiện tại. Trong lúc tải giữ dữ liệu cũ để màn hình không nhấp nháy.
  const last = useRef<{ gameId: string; win: LuckyWindow } | null>(null);
  if (win.status === "success") last.current = { gameId, win: win.data };
  const shown = win.status === "success" ? win.data : last.current?.gameId === gameId ? last.current.win : null;

  return (
    <>
      {/* Nền: khung đèn đỏ + rương vàng góc phải dưới, cố định theo khung nhìn, nằm sau nội dung. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/no-hu/background.jpeg" alt="" aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 h-full w-full select-none object-fill" />
      <HudCard className="relative z-30 flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-gray-300">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-neon" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M10 8.5v7l5-3.5z" /></svg>
            {t("noHu.selectGame")}
          </span>
          <GameDropdown lobbyId={category.lobbyId} currentId={category.id} currentName={category.name} />
          {shown?.nextAt != null && <NextRoundCountdown nextAt={shown.nextAt} onElapsed={win.reload} />}
        </div>
        <BackLink href={`/lobbies/${category.lobbyId}`} label={t("nav.backToLobbies")} />
      </HudCard>
      {win.status === "error" && !shown ? (
        <ErrorState error={win.error} onRetry={win.reload} />
      ) : shown ? (
        <Board key={`${gameId}|${shown.luckyTimeId ?? "none"}`} categoryId={gameId} win={shown} onStale={win.reload} />
      ) : (
        <BoardSkeleton />
      )}
    </>
  );
}
