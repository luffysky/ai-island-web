"use client";
// Widget 齒輪設定：依 zod configSchema（config-fields.ts）自動產表單 → PATCH /api/widgets/[id]。
// schema 是唯一真相：widget 加一個 config 欄位，這裡自動多一個控制項。
import { useEffect, useMemo, useState } from "react";
import { X, Loader2, RotateCcw } from "lucide-react";
import { editableConfigFields } from "@/lib/widgets/config-fields";
import { getWidgetDefinition, isWidgetId } from "@/lib/widgets/registry";
import type { WidgetInstance } from "@/lib/widgets/types";

/** enum 選項的人話標籤（找不到就顯示原值）。 */
const ENUM_LABELS: Record<string, string> = {
  "478": "4-7-8 放鬆呼吸",
  box: "方塊呼吸（4-4-4-4）",
  calm: "平靜慢呼吸",
};

type Props = {
  instance: WidgetInstance;
  onClose: () => void;
  onSaved: (widget: WidgetInstance) => void;
};

export function WidgetSettings({ instance, onClose, onSaved }: Props) {
  const type = String(instance.widget_type);
  const def = isWidgetId(type) ? getWidgetDefinition(type) : undefined;
  const fields = useMemo(() => (isWidgetId(type) ? editableConfigFields(type) : []), [type]);
  const [draft, setDraft] = useState<Record<string, unknown>>(() => ({
    ...((def?.defaultConfig as Record<string, unknown>) ?? {}),
    ...(instance.config ?? {}),
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Esc 關閉
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const set = (key: string, value: unknown) => setDraft((d) => ({ ...d, [key]: value }));

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      // 合併原 config：通用表單不處理的欄位（陣列等）原樣保留
      const config = { ...(instance.config ?? {}), ...draft };
      const r = await fetch(`/api/widgets/${instance.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config }),
      });
      const j = await r.json();
      if (!r.ok || !j.widget) throw new Error(j.error || "儲存失敗");
      onSaved({ ...instance, ...j.widget });
      onClose();
    } catch (e: any) {
      setError(e?.message ?? "儲存失敗");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label={`${def?.name ?? type} 設定`}>
      <div className="menu-surface w-full max-w-sm max-h-[85vh] overflow-y-auto rounded-2xl border border-border p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold">⚙️ {def?.name ?? type} 設定</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-bg-elevated" aria-label="關閉"><X size={16} /></button>
        </div>

        {fields.length === 0 ? (
          <p className="text-sm text-fg-muted py-4">這個 widget 沒有可調整的設定。</p>
        ) : (
          <div className="space-y-3">
            {fields.map((f) => {
              const v = draft[f.key];
              const id = `wcfg-${instance.id}-${f.key}`;
              if (f.kind === "boolean") {
                return (
                  <label key={f.key} htmlFor={id} className="flex items-center justify-between gap-3 text-sm cursor-pointer">
                    <span>{f.label}</span>
                    <input id={id} type="checkbox" checked={v === true} onChange={(e) => set(f.key, e.target.checked)} className="h-4 w-4 accent-[var(--color-accent)]" />
                  </label>
                );
              }
              return (
                <div key={f.key}>
                  <label htmlFor={id} className="block text-xs text-fg-muted mb-1">{f.label}</label>
                  {f.kind === "number" && (
                    <input
                      id={id}
                      type="number"
                      min={f.min}
                      max={f.max}
                      step={f.step}
                      value={typeof v === "number" ? v : f.default}
                      onChange={(e) => set(f.key, e.target.value === "" ? f.default : Number(e.target.value))}
                      className="w-full bg-bg border border-border rounded-lg px-2 py-1.5 text-sm"
                    />
                  )}
                  {f.kind === "enum" && (
                    <select id={id} value={String(v ?? f.default)} onChange={(e) => set(f.key, e.target.value)} className="w-full bg-bg border border-border rounded-lg px-2 py-1.5 text-sm">
                      {f.options.map((o) => <option key={o} value={o}>{ENUM_LABELS[o] ?? o}</option>)}
                    </select>
                  )}
                  {f.kind === "date" && (
                    <input id={id} type="date" value={String(v ?? "")} onChange={(e) => set(f.key, e.target.value)} className="w-full bg-bg border border-border rounded-lg px-2 py-1.5 text-sm" />
                  )}
                  {f.kind === "string" && (
                    <input id={id} type="text" maxLength={f.maxLength} value={String(v ?? "")} onChange={(e) => set(f.key, e.target.value)} className="w-full bg-bg border border-border rounded-lg px-2 py-1.5 text-sm" />
                  )}
                  {f.kind === "project" && (
                    <p className="text-xs text-fg-muted">（專案綁定請在該 widget 內設定）</p>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {error && <p className="text-xs text-rose-500 mt-3">{error}</p>}

        <div className="flex items-center justify-between gap-2 mt-4">
          <button
            onClick={() => setDraft({ ...((def?.defaultConfig as Record<string, unknown>) ?? {}) })}
            className="inline-flex items-center gap-1 text-xs text-fg-muted hover:text-fg"
            disabled={fields.length === 0}
          >
            <RotateCcw size={12} /> 回復預設
          </button>
          <div className="flex gap-2">
            <button onClick={onClose} className="text-sm px-3 py-1.5 rounded-lg border border-border">取消</button>
            <button onClick={save} disabled={saving || fields.length === 0} className="text-sm px-3 py-1.5 rounded-lg bg-accent text-black font-medium disabled:opacity-50 inline-flex items-center gap-1">
              {saving && <Loader2 size={13} className="animate-spin" />} 儲存
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
