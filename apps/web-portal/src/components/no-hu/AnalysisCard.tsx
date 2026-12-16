"use client";

import { useI18n } from "@/src/i18n/provider";
import { cn } from "@/src/lib/cn";
import type { LuckyDetails } from "@/src/lib/api/no-hu";
import { Radar } from "../ui/Radar";
import { Bone } from "./Bone";
import { NeonPanel } from "./NeonPanel";
import { RingGauge } from "./RingGauge";
import { StartButton } from "./StartButton";
import { ICON_BARS, ICON_CLOCK, ICON_CYCLE, ICON_FLAME, StatRow } from "./StatRow";
import { GOLD_TEXT, GREEN_TEXT } from "./text";

const delay = (ms: number) => ({ animationDelay: `${ms}ms` });
const ChartIcon = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" className="h-4 w-4" aria-hidden="true"><path d="M5 20V12M12 20V5M19 20V9" /></svg>;

type Props = {
  /** null = chưa bấm phân tích khung hiện tại. */
  details: LuckyDetails | null;
  /** Đang tải lịch lần đầu: giá trị là skeleton, nhãn / icon giữ nguyên. */
  loading: boolean;
  /** Category không có lịch: không phân tích được. */
  scheduleEmpty: boolean;
  /** Đang gọi API phân tích (radar). */
  busy: boolean;
  error: "insufficient" | "failed" | null;
  onStart: () => void;
  className?: string;
};

/**
 * Khung "KẾT QUẢ PHÂN TÍCH": chưa phân tích ⇒ nút tròn vàng; đang phân tích ⇒ radar; có kết quả ⇒ vòng % + 4 dòng.
 * Các ô văn bản (xu hướng, chu kỳ, thời điểm đẹp) là chữ HOST nhập trong file, hiển thị nguyên văn; ô rỗng (null) để trống.
 */
export function AnalysisCard({ details, loading, scheduleEmpty, busy, error, onStart, className }: Props) {
  const { t } = useI18n();

  let body;
  if (loading || details) {
    const bone = (w: string) => <Bone className={cn("h-5", w)} />;
    const d = loading ? null : details;
    body = (
      <div className="flex h-full flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4" role={loading ? "status" : undefined} aria-label={loading ? t("noHu.loading") : undefined}>
        <RingGauge percent={d?.confidence ?? 0} loading={loading} className="max-w-[260px] shrink-0 sm:w-[48%]" />
        <div className="flex w-full min-w-0 flex-1 flex-col gap-2.5">
          <StatRow icon={ICON_FLAME} label={t("noHu.statTrend")} className="animate-lucky-row-in" style={delay(150)}>
            {d ? <span className={cn("line-clamp-2 break-words leading-tight", GREEN_TEXT)} title={d.indicator ?? undefined}>{d.indicator ?? ""}</span> : bone("w-20")}
          </StatRow>
          <StatRow icon={ICON_CYCLE} label={t("noHu.statCycle")} className="animate-lucky-row-in" style={delay(300)}>
            {d ? <span className={cn("line-clamp-2 break-words leading-tight", GOLD_TEXT)} title={d.circleText ?? undefined}>{d.circleText ?? ""}</span> : bone("w-24")}
          </StatRow>
          <StatRow icon={ICON_BARS} label={t("noHu.statRtp")} className="animate-lucky-row-in" style={delay(450)}>
            {d ? <span className={GREEN_TEXT}>{d.rtp != null ? `${d.rtp}%` : ""}</span> : bone("w-14")}
          </StatRow>
          <StatRow icon={ICON_CLOCK} label={t("noHu.statBestTime")} className="animate-lucky-row-in" style={delay(600)}>
            {d ? <span className={cn("line-clamp-2 break-words leading-tight", GOLD_TEXT)} title={d.luckyTimeText ?? undefined}>{d.luckyTimeText ?? ""}</span> : bone("w-28")}
          </StatRow>
        </div>
      </div>
    );
  } else if (scheduleEmpty) {
    body = (
      <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-1.5 px-4 text-center">
        <h3 className="font-display text-base font-black uppercase tracking-wide text-white">{t("noHu.noSchedule")}</h3>
        <p className="max-w-[260px] text-xs leading-relaxed text-zinc-400">{t("noHu.noScheduleDescription")}</p>
      </div>
    );
  } else if (busy) {
    body = (
      <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-1" role="status">
        <Radar size={160} />
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-neon">{t("noHu.analyzing")}</span>
      </div>
    );
  } else {
    body = (
      <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-1">
        <StartButton onClick={onStart} />
        {error && <p className="text-center text-xs font-semibold text-red-300" role="alert">{t(error === "insufficient" ? "noHu.insufficient" : "noHu.analyzeError")}</p>}
      </div>
    );
  }

  return (
    <NeonPanel title={t("noHu.resultTitle")} icon={ChartIcon} className={cn("animate-slide-in-right", className)} style={delay(240)} bodyClassName="h-full px-3 pb-4 sm:px-5">
      {body}
    </NeonPanel>
  );
}
