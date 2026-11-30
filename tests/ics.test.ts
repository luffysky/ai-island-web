import { describe, it, expect } from "vitest";
import { buildAllDayIcs, icsEscape, icsFold, icsDate, googleCalendarUrl } from "@/lib/ics";

describe("ics", () => {
  it("escape 特殊字元", () => {
    expect(icsEscape("a,b;c\\d\ne")).toBe("a\\,b\\;c\\\\d\\ne");
  });

  it("日期格式", () => {
    expect(icsDate("2026-12-31")).toBe("20261231");
    expect(icsDate("nope")).toBeNull();
  });

  it("折行每行 ≤ 75 bytes 且不切斷中文", () => {
    const folded = icsFold("SUMMARY:" + "報名截止日".repeat(20));
    const enc = new TextEncoder();
    for (const line of folded.split("\r\n")) expect(enc.encode(line).length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, "")).toBe("SUMMARY:" + "報名截止日".repeat(20));
  });

  it("全天事件 DTEND = 隔天、跨年也正確，含提醒", () => {
    const ics = buildAllDayIcs({ uid: "x@y", date: "2026-12-31", title: "截止" }, new Date("2026-11-30T00:00:00Z"))!;
    expect(ics).toContain("DTSTART;VALUE=DATE:20261231");
    expect(ics).toContain("DTEND;VALUE=DATE:20270101");
    expect(ics).toContain("TRIGGER:-P3D");
    expect(ics).toContain("DTSTAMP:20261130T000000Z");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("壞日期回 null", () => {
    expect(buildAllDayIcs({ uid: "x", date: "", title: "t" })).toBeNull();
    expect(googleCalendarUrl({ date: "bad", title: "t" })).toBeNull();
  });

  it("Google 日曆連結", () => {
    const u = googleCalendarUrl({ date: "2026-03-01", title: "報名截止" })!;
    expect(u).toContain("dates=20260301%2F20260302");
  });
});
