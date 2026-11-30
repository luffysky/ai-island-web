/**
 * 首頁關卡地圖：由「每章完成課數」推導六大關卡狀態（純函式、可單元測試）。
 *   - 該關所有課都完成 → done
 *   - 第一個還沒完成的關 → current
 *   - 其餘 → unlocked（不假造鎖定限制）
 */
export type StageState = "done" | "current" | "unlocked" | "locked";

export type StageLessonInfo = {
  stage: number;
  /** 該關每章的課數：chapterId → lessonCount */
  lessonsByChapter: Record<number, number>;
};

export function computeStageStates(
  stages: StageLessonInfo[],
  progress: Record<number, number>,
): Record<number, StageState> {
  const isDone = (s: StageLessonInfo) => {
    const entries = Object.entries(s.lessonsByChapter);
    const total = entries.reduce((sum, [, n]) => sum + n, 0);
    if (total === 0) return false;
    // 每章完成數封頂在該章課數（避免重複紀錄灌爆）
    const done = entries.reduce((sum, [cid, n]) => sum + Math.min(n, progress[Number(cid)] ?? 0), 0);
    return done >= total;
  };
  const states: Record<number, StageState> = {};
  let currentAssigned = false;
  for (const s of stages) {
    if (isDone(s)) {
      states[s.stage] = "done";
    } else if (!currentAssigned) {
      states[s.stage] = "current";
      currentAssigned = true;
    } else {
      states[s.stage] = "unlocked";
    }
  }
  return states;
}
