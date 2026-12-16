"use client";

import { useI18n } from "@/src/i18n/provider";
import { cn } from "@/src/lib/cn";
import { NeonPanel } from "./NeonPanel";
import { TrendBars } from "./TrendBars";

const TrendIcon = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true"><path d="M4 18 9 12l4 3 7-9M15 6h5v5" /></svg>;

/** Khung "BIỂU ĐỒ XU HƯỚNG NỔ HŨ & TẦN SUẤT TRÚNG". Category chưa có lịch ⇒ chỉ thông báo. */
export function ChartCard({ history, current, loading, scheduleEmpty, className }: { history: number[]; current: number | null; loading: boolean; scheduleEmpty: boolean; className?: string }) {
  const { t } = useI18n();
  return (
    <NeonPanel title={t("noHu.chartTitle")} icon={TrendIcon} className={cn("animate-slide-in-right", className)} style={{ animationDelay: "320ms" }} bodyClassName="flex flex-col justify-center">
      {scheduleEmpty && !loading
        ? <p className="py-16 text-center text-sm text-slate-hud">{t("noHu.noScheduleDescription")}</p>
        : <TrendBars history={history} current={current} loading={loading} />}
    </NeonPanel>
  );
}
