import { describe, it, expect } from "vitest";
import { computeStageStates, type StageLessonInfo } from "@/lib/stage-progress";

const stages: StageLessonInfo[] = [
  { stage: 1, lessonsByChapter: { 1: 3, 2: 2 } },
  { stage: 2, lessonsByChapter: { 3: 4 } },
  { stage: 3, lessonsByChapter: { 4: 1 } },
];

describe("computeStageStates", () => {
  it("沒有進度 → 第 1 關 current、其餘 unlocked", () => {
    expect(computeStageStates(stages, {})).toEqual({ 1: "current", 2: "unlocked", 3: "unlocked" });
  });

  it("第 1 關全部完成 → done，第 2 關變 current", () => {
    expect(computeStageStates(stages, { 1: 3, 2: 2 })).toEqual({ 1: "done", 2: "current", 3: "unlocked" });
  });

  it("單章完成數超過課數不會讓別章被算完成", () => {
    expect(computeStageStates(stages, { 1: 99 })[1]).toBe("current");
  });

  it("跳關完成：前面沒完成的仍是 current、後面完成的標 done", () => {
    expect(computeStageStates(stages, { 3: 4 })).toEqual({ 1: "current", 2: "done", 3: "unlocked" });
  });

  it("沒有課的關卡不算完成", () => {
    expect(computeStageStates([{ stage: 1, lessonsByChapter: {} }], {})).toEqual({ 1: "current" });
  });
});
