/**
 * 極簡 iCalendar（RFC 5545）產生器：全天事件 + 提前提醒。
 * 用在機會島「截止日加到行事曆」——免 OAuth、Google / Apple / Outlook 都能匯入。
 */

/** RFC 5545 TEXT 跳脫：反斜線、分號、逗號、換行。 */
export function icsEscape(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** 長行折行（每行 ≤ 75 octets，續行以空白開頭）。以 UTF-8 位元組計、不切斷多位元組字元。 */
export function icsFold(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = "";
  let curBytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    const limit = out.length === 0 ? 75 : 74; // 續行前面多一個空白
    if (curBytes + b > limit) {
      out.push(cur);
      cur = "";
      curBytes = 0;
    }
    cur += ch;
    curBytes += b;
  }
  if (cur) out.push(cur);
  return out.map((l, i) => (i === 0 ? l : " " + l)).join("\r\n");
}

/** 'YYYY-MM-DD' → 'YYYYMMDD'；格式不對回 null。 */
export function icsDate(isoDate: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate ?? "");
  return m ? `${m[1]}${m[2]}${m[3]}` : null;
}

function nextDay(isoDate: string): string {
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}

export type AllDayEvent = {
  uid: string;
  /** 'YYYY-MM-DD' */
  date: string;
  title: string;
  description?: string;
  url?: string;
  /** 提前幾天提醒（預設 [3, 1]） */
  remindDaysBefore?: number[];
};

export function buildAllDayIcs(ev: AllDayEvent, now: Date = new Date()): string | null {
  const start = icsDate(ev.date);
  if (!start) return null;
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AI Island//Opportunity//ZH-TW",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${ev.uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${start}`,
    `DTEND;VALUE=DATE:${nextDay(ev.date)}`,
    `SUMMARY:${icsEscape(ev.title)}`,
  ];
  if (ev.description) lines.push(`DESCRIPTION:${icsEscape(ev.description)}`);
  if (ev.url) lines.push(`URL:${ev.url}`);
  for (const d of ev.remindDaysBefore ?? [3, 1]) {
    lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsEscape(ev.title)}`, `TRIGGER:-P${d}D`, "END:VALARM");
  }
  lines.push("END:VEVENT", "END:VCALENDAR");
  return lines.map(icsFold).join("\r\n") + "\r\n";
}

/** Google Calendar「新增活動」範本連結（全天事件，免 OAuth）。 */
export function googleCalendarUrl(ev: Pick<AllDayEvent, "date" | "title" | "description">): string | null {
  const start = icsDate(ev.date);
  if (!start) return null;
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: ev.title,
    dates: `${start}/${nextDay(ev.date)}`,
  });
  if (ev.description) p.set("details", ev.description);
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}
