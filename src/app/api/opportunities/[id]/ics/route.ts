import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase-admin";
import { buildAllDayIcs } from "@/lib/ics";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/opportunities/[id]/ics — 報名截止日 .ics（全天事件 + 前 3 天 / 前 1 天提醒）。 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = createSupabaseAdmin();
  const { data: o } = await admin
    .from("opportunities")
    .select("id, name, organizer, application_deadline, official_url")
    .eq("id", id)
    .maybeSingle();
  if (!o || !o.application_deadline) {
    return NextResponse.json({ error: "no_deadline" }, { status: 404 });
  }

  const pageUrl = `${req.nextUrl.origin}/opportunities/${o.id}`;
  const ics = buildAllDayIcs({
    uid: `opportunity-${o.id}@ai-island`,
    date: String(o.application_deadline),
    title: `報名截止：${o.name}`,
    description: [o.organizer ? `主辦：${o.organizer}` : "", o.official_url ? `官網：${o.official_url}` : "", `AI 島：${pageUrl}`]
      .filter(Boolean)
      .join("\n"),
    url: pageUrl,
  });
  if (!ics) return NextResponse.json({ error: "bad_date" }, { status: 422 });

  return new NextResponse(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="opportunity-${o.id}.ics"`,
      "Cache-Control": "public, max-age=300",
    },
  });
}
