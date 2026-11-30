import { createSupabaseAdmin } from "@/lib/supabase-admin";
import { PageHero } from "@/components/admin/PageHero";
import { KeyRound } from "lucide-react";
import { ApiKeysAdminClient, type AdminApiKey } from "./ApiKeysAdminClient";

export const dynamic = "force-dynamic";

/**
 * 後台：對外 v1 API key 管理（`api_keys_v1`）。
 * 使用者自助頁 = /me/api-keys；這裡給管理員看全站用量、停用可疑 key、調額度、歸零用量。
 */
export default async function AdminApiKeysPage() {
  const admin = createSupabaseAdmin();
  const { data: keys } = await admin
    .from("api_keys_v1")
    .select("id, user_id, name, key_prefix, quota_per_month, used_this_month, quota_reset_at, active, last_used_at, created_at")
    .order("created_at", { ascending: false })
    .limit(500);

  const userIds = [...new Set((keys ?? []).map((k: any) => k.user_id as string))];
  const { data: profiles } = userIds.length
    ? await admin.from("profiles").select("id, username, display_name").in("id", userIds)
    : { data: [] as any[] };
  const nameById = new Map(
    (profiles ?? []).map((p: any) => [p.id as string, (p.display_name || p.username || "") as string]),
  );

  const rows: AdminApiKey[] = (keys ?? []).map((k: any) => ({
    ...k,
    owner: nameById.get(k.user_id) || k.user_id.slice(0, 8),
  }));

  const active = rows.filter((r) => r.active).length;
  const callsThisMonth = rows.reduce((s, r) => s + (r.used_this_month ?? 0), 0);

  return (
    <div>
      <PageHero
        icon={KeyRound}
        title="對外 API Key 管理"
        desc="全站 v1 API key（/api/v1/*）。停用可疑 key、調整每月額度、歸零用量。明文 key 只在使用者生成當下顯示一次——要輪替就停用舊的、請使用者到 /me/api-keys 生新的。"
        gradient="from-amber-500/10 via-orange-500/10 to-rose-500/10"
        borderColor="border-amber-500/30"
      />
      <div className="grid grid-cols-3 gap-3 mb-4">
        <Stat label="全部 key" value={rows.length} />
        <Stat label="啟用中" value={active} />
        <Stat label="本月呼叫數" value={callsThisMonth} />
      </div>
      <ApiKeysAdminClient initial={rows} />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-bg-card border border-border p-3">
      <div className="text-[11px] text-fg-muted">{label}</div>
      <div className="text-xl font-bold tabular-nums">{value.toLocaleString()}</div>
    </div>
  );
}
