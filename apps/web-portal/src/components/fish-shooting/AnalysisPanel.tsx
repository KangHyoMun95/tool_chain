"use client";

import type { ReactNode } from "react";
import { useI18n } from "@/src/i18n/provider";
import type { FishShootingDetails } from "@/src/lib/api/fish-shooting";
import { PANEL_ANALYSIS } from "./frames";
import { Bone } from "./Skeleton";
import { PanelTitle } from "./PanelTitle";
import { StatRow } from "./StatRow";
import type { Phase } from "./phase";

const svg = (d: string) => <svg viewBox="0 0 24 24" className="h-8 w-8 fill-current"><path d={d} /></svg>;
const ICON_LAYERS = svg("M12 3l9 5-9 5-9-5 9-5zm0 11l7.5-4.2L21 11l-9 5-9-5 1.5-1.2L12 14zm0 4l7.5-4.2L21 15l-9 5-9-5 1.5-1.2L12 18z");
const ICON_CYCLE = svg("M12 5a7 7 0 016.3 4H16v2h6V5h-2v2.3A9 9 0 003 12h2a7 7 0 017-7zm7 7a7 7 0 01-12.3 4.6H9v-2H3v6h2v-2.3A9 9 0 0021 12h-2z");
const ICON_BULLET = svg("M14 3l7 7-3 3-2-2-6 6H6l-2 2-1-1 2-2v-3l6-6-2-2 3-3z");
const ICON_TARGET = svg("M12 3a9 9 0 100 18 9 9 0 000-18zm0 4a5 5 0 110 10 5 5 0 010-10zm0 3a2 2 0 100 4 2 2 0 000-4z");

/** Thẻ "KẾT QUẢ PHÂN TÍCH": 4 hàng (giá trị là text từ dữ liệu, hiển thị nguyên văn). Chỉ có giá trị khi đã trả phí (`phase = ready`). */
export function AnalysisPanel({ phase, details }: { phase: Phase; details: FishShootingDetails | null }) {
  const { t } = useI18n();
  let body: ReactNode;
  if (phase === "loading") {
    // Chỉ GIÁ TRỊ (cần API) là skeleton; icon + nhãn giữ nguyên.
    body = (
      <div className="flex flex-1 flex-col justify-between gap-2.5" role="status" aria-label={t("fishShooting.loading")}>
        <StatRow icon={ICON_LAYERS} label={t("fishShooting.volatility")}><Bone className="h-6 w-24" /></StatRow>
        <StatRow icon={ICON_CYCLE} label={t("fishShooting.cycle")}><Bone className="h-6 w-32" /></StatRow>
        <StatRow icon={ICON_BULLET} label={t("fishShooting.ammo")}><Bone className="h-6 w-32" /></StatRow>
        <StatRow icon={ICON_TARGET} label={t("fishShooting.focus")}><Bone className="h-6 w-16" /></StatRow>
      </div>
    );
  } else if (phase === "ready" && details) {
    body = (
      <div className="flex flex-1 flex-col justify-between gap-2.5">
        <StatRow icon={ICON_LAYERS} label={t("fishShooting.volatility")}>{details.fluctuations}</StatRow>
        <StatRow icon={ICON_CYCLE} label={t("fishShooting.cycle")}>{details.circleText}</StatRow>
        <StatRow icon={ICON_BULLET} label={t("fishShooting.ammo")}>{details.bulletText}</StatRow>
        <StatRow icon={ICON_TARGET} label={t("fishShooting.focus")} tone="ai">{details.focusText}</StatRow>
      </div>
    );
  } else {
    // empty (category chưa có lịch) hoặc locked (chưa trả phí): không có giá trị nào để hiện.
    const locked = phase === "locked";
    body = (
      <div className="flex flex-1 flex-col items-center justify-center gap-1 py-8 text-center">
        <p className="font-display text-base font-bold text-white">{t(locked ? "fishShooting.lockedTitle" : "fishShooting.emptyTitle")}</p>
        <p className="text-sm text-slate-hud">{t(locked ? "fishShooting.lockedDesc" : "fishShooting.emptyDesc")}</p>
      </div>
    );
  }
  return (
    <section className="relative flex min-h-[360px] animate-slide-in-right flex-col gap-3 p-1 sm:p-2" style={{ ...PANEL_ANALYSIS, animationDelay: "280ms" }}>
      <PanelTitle icon="clipboard" className="-top-[46px]">{t("fishShooting.resultTitle")}</PanelTitle>
      {body}
    </section>
  );
}
