"use client";

import { useState } from "react";
import { useApi } from "@/src/hooks/use-api";
import { useI18n } from "@/src/i18n/provider";
import type { Category } from "@/src/lib/api/catalog";
import { ApiError } from "@/src/lib/api/client";
import { fetchFishShootingWindow, unlockFishShooting, type FishShootingDetails, type FishShootingWindow } from "@/src/lib/api/fish-shooting";
import { ErrorState } from "../DataStates";
import { AnalysisPanel } from "./AnalysisPanel";
import { GamePicker } from "./GamePicker";
import type { Phase } from "./phase";
import { ScanPanel } from "./ScanPanel";
import { TargetSuggestionCard, TARGET_MIN_PERCENT } from "./TargetSuggestionCard";

/** Phần phân tích của MỘT khung giờ: key theo khung nên sang khung mới thì trạng thái "đã phân tích" tự reset. win = null ⇒ đang tải lịch. */
function Board({ categoryId, win }: { categoryId: string; win: FishShootingWindow | null }) {
  const { t } = useI18n();
  const [details, setDetails] = useState<FishShootingDetails | null>(win?.details ?? null);
  const [unlocking, setUnlocking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const phase: Phase = !win || unlocking ? "loading" : win.scheduleEmpty ? "empty" : details ? "ready" : "locked";

  const start = async () => {
    if (!win?.fishShootingId || unlocking) return;
    setError(null);
    setUnlocking(true);
    try {
      setDetails(await unlockFishShooting(categoryId, win.fishShootingId));
    } catch (e) {
      setError(t(e instanceof ApiError && e.status === 402 && e.code === "INSUFFICIENT_BALANCE" ? "fishShooting.insufficient" : "fishShooting.analyzeError"));
    } finally {
      setUnlocking(false);
    }
  };

  return (
    <>
      <div aria-busy={phase === "loading"} className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
        <ScanPanel phase={phase} percent={details?.analysisPercent ?? null} onStart={start} error={error} />
        <AnalysisPanel phase={phase} details={details} />
      </div>
      {/* "Đề xuất mục tiêu" chỉ hiện khi đã có chi tiết và focus_boss_percent >= TARGET_MIN_PERCENT (chưa trả phí / đang tải / thấp hơn ngưỡng ⇒ ẩn cả khối). */}
      {phase === "ready" && details?.focusBossPercent != null && details.focusBossPercent >= TARGET_MIN_PERCENT && (
        <TargetSuggestionCard phase={phase} hitRate={details.focusBossPercent} />
      )}
    </>
  );
}

/**
 * Trang chi tiết category của lobby BẮN CÁ ("Tool dự đoán bắn cá AI"). Danh sách game ở dropdown là category thật; lịch và chi tiết lấy từ
 * `lib/api/fish-shooting.ts` (hiện là dữ liệu giả). Chưa trả phí chỉ có khung giờ + nút bắt đầu; chi tiết chỉ hiện sau khi mở khóa.
 */
export function FishShootingDetail({ category }: { category: Category }) {
  const win = useApi(() => fetchFishShootingWindow(category.id), [category.id]);
  const data = win.status === "success" ? win.data : null;

  return (
    <div className="flex flex-col gap-3.5 pb-[26vw] sm:pb-[26vw]">
      <GamePicker category={category} timePredict={data?.timePredict ?? null} nextAt={data?.nextAt ?? null} onElapsed={win.reload} />
      {win.status === "error" ? (
        <ErrorState error={win.error} onRetry={win.reload} />
      ) : (
        <Board key={`${category.id}|${data?.fishShootingId ?? "loading"}`} categoryId={category.id} win={data} />
      )}
      {/* Hình cuối trang: `object-contain` trong hộp đúng tỉ lệ ảnh (3:1) nên thấy trọn cả ảnh; neo đáy màn hình, nằm DƯỚI nội dung (nội dung chừa pb = 26vw). */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/fish-shooting/background_approximation.png" alt="" aria-hidden="true" className="pointer-events-none fixed inset-x-0 bottom-0 -z-10 aspect-[3/1] w-full select-none object-contain object-bottom [mask-image:linear-gradient(to_bottom,transparent,#000_25%)]" />
    </div>
  );
}
