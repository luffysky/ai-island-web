"use client";

import { useMemo, useState } from "react";
import { Power, RotateCcw, Save, Search } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { useConfirm } from "@/components/ui/ConfirmDialog";

export type AdminApiKey = {
  id: string;
  user_id: string;
  owner: string;
  name: string;
  key_prefix: string;
  quota_per_month: number;
  used_this_month: number;
  quota_reset_at: string | null;
  active: boolean;
  last_used_at: string | null;
  created_at: string;
};

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("zh-TW", { hour12: false, timeZone: "Asia/Taipei" }) : "—";

export function ApiKeysAdminClient({ initial }: { initial: AdminApiKey[] }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [keys, setKeys] = useState(initial);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "disabled">("all");
  const [quotaDraft, setQuotaDraft] = useState<Record<string, string>>({});

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return keys.filter((k) => {
      if (filter === "active" && !k.active) return false;
      if (filter === "disabled" && k.active) return false;
      if (!needle) return true;
      return [k.owner, k.name, k.key_prefix].some((s) => s.toLowerCase().includes(needle));
    });
  }, [keys, q, filter]);

  const patch = async (id: string, body: Record<string, unknown>, okMsg: string) => {
    try {
      const res = await fetch("/api/admin/api-keys", {
        credentials: "include",
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...body }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "failed");
      setKeys((ks) => ks.map((k) => (k.id === id ? { ...k, ...j.key } : k)));
      toast.success(okMsg);
    } catch (e: any) {
      toast.error(`失敗：${e?.message ?? ""}`);
    }
  };

  const toggle = async (k: AdminApiKey) => {
    if (k.active) {
      const ok = await confirm({
        title: `停用 ${k.key_prefix}…？`,
        description: `擁有者：${k.owner}。停用後這把 key 打 /api/v1/* 會回 403；使用者可在 /me/api-keys 生新 key。`,
        confirmLabel: "停用",
        destructive: true,
      });
      if (!ok) return;
    }
    await patch(k.id, { active: !k.active }, k.active ? "已停用" : "已重新啟用");
  };

  const saveQuota = async (k: AdminApiKey) => {
    const v = Number(quotaDraft[k.id]);
    if (!Number.isInteger(v) || v < 0) return toast.error("額度要是 0 以上的整數");
    await patch(k.id, { quota_per_month: v }, "額度已更新");
    setQuotaDraft((d) => {
      const rest = { ...d };
      delete rest[k.id];
      return rest;
    });
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="搜尋擁有者 / 名稱 / 前綴"
            className="w-full bg-bg border border-border rounded-lg pl-8 pr-2 py-1.5 text-sm"
          />
        </div>
        {(["all", "active", "disabled"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`text-xs px-3 py-1.5 rounded-lg border ${filter === f ? "border-accent text-accent" : "border-border text-fg-muted"}`}
          >
            {f === "all" ? "全部" : f === "active" ? "啟用中" : "已停用"}
          </button>
        ))}
      </div>

      <div className="rounded-xl bg-bg-card border border-border overflow-x-auto">
        <table className="w-full text-sm min-w-[860px]">
          <thead className="bg-bg-elevated text-fg-muted text-xs">
            <tr>
              <th className="text-left px-3 py-2">擁有者</th>
              <th className="text-left px-3 py-2">名稱 / 前綴</th>
              <th className="text-left px-3 py-2">本月用量</th>
              <th className="text-left px-3 py-2">每月額度</th>
              <th className="text-left px-3 py-2">最後使用</th>
              <th className="text-left px-3 py-2">建立</th>
              <th className="text-left px-3 py-2">狀態</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((k) => {
              const pct = k.quota_per_month > 0 ? Math.min(100, (k.used_this_month / k.quota_per_month) * 100) : 100;
              return (
                <tr key={k.id} className="border-t border-border align-middle">
                  <td className="px-3 py-2">{k.owner}</td>
                  <td className="px-3 py-2">
                    <div className="font-medium">{k.name}</div>
                    <div className="font-mono text-[11px] text-fg-muted">{k.key_prefix}…</div>
                  </td>
                  <td className="px-3 py-2">
                    <div className="tabular-nums">{k.used_this_month} / {k.quota_per_month}</div>
                    <div className="h-1 mt-1 w-24 rounded bg-border overflow-hidden">
                      <div className={`h-full ${pct >= 90 ? "bg-rose-500" : "bg-accent"}`} style={{ width: `${pct}%` }} />
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        value={quotaDraft[k.id] ?? String(k.quota_per_month)}
                        onChange={(e) => setQuotaDraft((d) => ({ ...d, [k.id]: e.target.value }))}
                        className="w-24 bg-bg border border-border rounded px-2 py-1 text-xs tabular-nums"
                      />
                      {quotaDraft[k.id] !== undefined && quotaDraft[k.id] !== String(k.quota_per_month) && (
                        <button onClick={() => saveQuota(k)} className="p-1 rounded text-accent hover:bg-accent/10" title="儲存額度">
                          <Save size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-xs text-fg-muted whitespace-nowrap">{fmt(k.last_used_at)}</td>
                  <td className="px-3 py-2 text-xs text-fg-muted whitespace-nowrap">{fmt(k.created_at)}</td>
                  <td className="px-3 py-2">
                    <span className={`text-[11px] px-2 py-0.5 rounded-full ${k.active ? "bg-emerald-500/15 text-emerald-500" : "bg-rose-500/15 text-rose-500"}`}>
                      {k.active ? "啟用" : "停用"}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1 justify-end">
                      <button
                        onClick={() => patch(k.id, { reset_usage: true }, "本月用量已歸零")}
                        className="p-1.5 rounded-lg border border-border hover:border-accent"
                        title="本月用量歸零"
                      >
                        <RotateCcw size={13} />
                      </button>
                      <button
                        onClick={() => toggle(k)}
                        className={`p-1.5 rounded-lg border ${k.active ? "border-rose-500/40 text-rose-500 hover:bg-rose-500/10" : "border-emerald-500/40 text-emerald-500 hover:bg-emerald-500/10"}`}
                        title={k.active ? "停用" : "重新啟用"}
                      >
                        <Power size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {shown.length === 0 && (
              <tr>
                <td colSpan={8} className="px-3 py-10 text-center text-fg-muted text-sm">沒有符合的 key</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
