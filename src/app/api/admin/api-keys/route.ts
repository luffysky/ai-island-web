import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { createSupabaseAdmin } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * PATCH /api/admin/api-keys — 後台管理對外 v1 API key（`api_keys_v1`）。
 *   { id, active?: boolean, quota_per_month?: number, reset_usage?: true }
 *
 * 「輪替」= 後台停用舊 key → 使用者到 /me/api-keys 自己生新的
 * （plain key 只在生成當下回給本人一次，後台永遠拿不到明文，所以不能代生）。
 * 每次變更寫 audit_logs。
 */
export async function PATCH(req: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  const body = await req.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id : "";
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const patch: Record<string, unknown> = {};
  if (typeof body.active === "boolean") patch.active = body.active;
  if (body.quota_per_month !== undefined) {
    const q = Number(body.quota_per_month);
    if (!Number.isInteger(q) || q < 0 || q > 1_000_000) {
      return NextResponse.json({ error: "quota_per_month 必須是 0–1,000,000 的整數" }, { status: 400 });
    }
    patch.quota_per_month = q;
  }
  if (body.reset_usage === true) {
    patch.used_this_month = 0;
    patch.quota_reset_at = new Date().toISOString();
  }
  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "nothing to update" }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data: before } = await admin
    .from("api_keys_v1")
    .select("id, user_id, key_prefix, active, quota_per_month, used_this_month")
    .eq("id", id)
    .maybeSingle();
  if (!before) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const { data, error } = await admin
    .from("api_keys_v1")
    .update(patch)
    .eq("id", id)
    .select("id, active, quota_per_month, used_this_month, quota_reset_at")
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await admin.from("audit_logs").insert({
    actor_id: gate.userId,
    actor_username: gate.username,
    action: "api_key_v1.update",
    target_type: "api_key_v1",
    target_id: id,
    changes: { before, after: patch },
    ip: req.headers.get("x-forwarded-for") || null,
    user_agent: req.headers.get("user-agent") || null,
  });

  return NextResponse.json({ ok: true, key: data });
}
