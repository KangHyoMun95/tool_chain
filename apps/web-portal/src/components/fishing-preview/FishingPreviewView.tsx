"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { LOADING_SCENARIO_ID, MOCK_LOAD_MS, MOCK_SCENARIOS } from "@/app/dev/preview-design/mock-data";
import { NeonButton } from "@/src/components/ui/NeonButton";
import { useI18n } from "@/src/i18n/provider";
import { cn } from "@/src/lib/cn";
import { AnalysisPanel } from "./AnalysisPanel";
import { PAGE_BG } from "./frames";
import { AppHeader } from "@/src/components/shell/AppHeader";
import { GamePicker } from "./GamePicker";
import { ScanPanel } from "./ScanPanel";
import { TargetSuggestionCard } from "./TargetSuggestionCard";

/** Trang thử "Tool dự đoán bắn cá AI" (dữ liệu giả; AppHeader là header thật của portal, chỉ gọi /auth/me khi đã đăng nhập). Thanh chọn dữ liệu mẫu chỉ để xem các trạng thái. */
export function FishingPreviewView() {
  const { t } = useI18n();
  const initial = useSearchParams().get("s");   // ?s=long | single | empty: mở thẳng một dữ liệu mẫu
  const [id, setId] = useState(initial === LOADING_SCENARIO_ID || MOCK_SCENARIOS.some((x) => x.id === initial) ? (initial as string) : MOCK_SCENARIOS[0].id);
  const data = (MOCK_SCENARIOS.find((s) => s.id === id) ?? MOCK_SCENARIOS[0]).data;
  // Giả lập gọi API: mỗi lần vào trang / đổi mẫu, các GIÁ TRỊ hiện skeleton MOCK_LOAD_MS rồi mới có dữ liệu (nhãn giữ nguyên); mẫu "loading" giữ skeleton mãi.
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    // Mẫu "chưa có dữ liệu" không có nhãn / giá trị để chờ (các khối vốn đã là trạng thái rỗng) nên không hiện skeleton.
    const empty = data.analysis === null && data.target === null;
    setLoading(!empty);
    if (empty || id === LOADING_SCENARIO_ID) return;
    const timer = setTimeout(() => setLoading(false), MOCK_LOAD_MS);
    return () => clearTimeout(timer);
  }, [id, data.analysis, data.target]);
  return (
    <div style={PAGE_BG} className="relative flex min-h-screen flex-col overflow-hidden">
      <main aria-busy={loading} className="relative z-10 mx-auto flex w-full max-w-[1240px] flex-col gap-3.5 p-2.5 pb-[26vw] sm:p-4 sm:pb-[26vw]">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-hud">
          <span>{t("fishingPreview.scenario")}</span>
          {MOCK_SCENARIOS.map((s) => (
            <NeonButton key={s.id} variant={s.id === id ? "primary" : "ghost"} className={cn("px-3 py-1 text-xs")} onClick={() => setId(s.id)}>{s.label}</NeonButton>
          ))}
          <NeonButton variant={id === LOADING_SCENARIO_ID ? "primary" : "ghost"} className="px-3 py-1 text-xs" onClick={() => setId(LOADING_SCENARIO_ID)}>{t("fishingPreview.loading")}</NeonButton>
        </div>
        <AppHeader />
        <GamePicker loading={loading} />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
          <ScanPanel key={id} scan={data.scan} loading={loading} />
          <AnalysisPanel analysis={data.analysis} loading={loading} />
        </div>
        <TargetSuggestionCard target={data.target} loading={loading} />
      </main>
      {/* Hình cuối trang: `object-contain` trong hộp đúng tỉ lệ ảnh (3:1) nên thấy trọn cả ảnh; neo đáy, nằm DƯỚI nội dung. main chừa pb = 26vw (~80% chiều cao ảnh) nên block cuối chỉ đè lên mép trên (vùng mờ) của ảnh. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/dev-preview/background_approximation.png" alt="" aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-0 aspect-[3/1] w-full select-none object-contain object-bottom [mask-image:linear-gradient(to_bottom,transparent,#000_25%)]" />
    </div>
  );
}
