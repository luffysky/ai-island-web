"use client";

import { useEffect, useState } from "react";
import { WorldMap, type MapNode } from "./world";
import { computeStageStates, type StageLessonInfo } from "@/lib/stage-progress";

export type { StageLessonInfo };

/**
 * 首頁關卡地圖的「真實進度」層。
 *
 * 首頁是 ISR（revalidate=30）、伺服器端拿不到個人進度 → 這裡在瀏覽器打
 * `/api/me/chapter-progress`（未登入回 {}），用「每章完成課數」算每關狀態：
 *   - 該關所有課都完成 → done
 *   - 第一個還沒完成的關 → current
 *   - 其餘 → unlocked（不假造鎖定限制）
 * 未登入 / 沒任何進度 → 維持預設（第 1 關 current）。
 */
export function StageProgressMap({
  nodes,
  stages,
  image,
  aspect,
  imageObjectFit,
  className,
}: {
  nodes: MapNode[];
  stages: StageLessonInfo[];
  image?: string;
  aspect?: string;
  imageObjectFit?: "cover" | "contain";
  className?: string;
}) {
  const [states, setStates] = useState<Record<number, MapNode["state"]> | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/me/chapter-progress", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const progress = (j?.progress ?? {}) as Record<number, number>;
        if (cancelled || Object.keys(progress).length === 0) return;
        setStates(computeStageStates(stages, progress));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [stages]);

  const shown = states
    ? nodes.map((n) => ({ ...n, state: states[Number(n.id)] ?? n.state }))
    : nodes;

  return <WorldMap nodes={shown} image={image} aspect={aspect} imageObjectFit={imageObjectFit} className={className} />;
}
