import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";
import { fetchAiRoleAccess, updateAiRoleAccess, logOpsAudit, type AiRoleAccessRow } from "../lib/api";
import { SectionCard, Loading, Empty } from "./shared";

export function PermissionsTab() {
  const [rows, setRows] = useState<AiRoleAccessRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try { setRows(await fetchAiRoleAccess()); } catch { setRows([]); } finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const patch = (id: string, p: Partial<AiRoleAccessRow>) => setRows(rs => rs.map(r => r.id === id ? { ...r, ...p } : r));

  const save = async (row: AiRoleAccessRow) => {
    setSaving(row.id);
    try {
      await updateAiRoleAccess(row.id, row);
      await logOpsAudit("ai_role_access_updated", row.id, { role: row.role_name });
      toast.success(`Иҷозатҳои «${row.role_name}» захира шуд`);
    } catch (err) {
      toast.error(`Хато: ${err instanceof Error ? err.message : "Номаълум"}`);
    } finally {
      setSaving(null);
    }
  };

  if (loading) return <Loading />;

  return (
    <div className="p-6 w-full space-y-4">
      <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
        Ин ҷадвал воқеан аз ai-chat/ai-assistant/library-chat дар лаҳзаи ҳар дархост санҷида мешавад (rate limiting). Тағйирот фавран амал мекунад.
      </p>
      {rows.length === 0 && <SectionCard title="Иҷозатҳои AI аз рӯи нақш"><Empty text="ai_role_access холист ё RLS монеъ шуд" /></SectionCard>}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      {rows.map(row => (
        <SectionCard key={row.id} title={row.role_name}>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
            {([
              ["can_access_chat", "Дастрасии чат"],
              ["can_access_knowledge_base", "Дастрасии дониш"],
              ["can_export_chat", "Содироти чат"],
              ["can_create_course_content", "Эҷоди мазмун"],
              ["can_analyze_results", "Таҳлили натиҷа"],
            ] as const).map(([key, label]) => (
              <label key={key} className="flex items-center gap-1.5 text-xs" style={{ color: "hsl(var(--foreground))" }}>
                <input type="checkbox" checked={!!row[key]} onChange={e => patch(row.id, { [key]: e.target.checked } as Partial<AiRoleAccessRow>)} />
                {label}
              </label>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <p className="text-xs mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳадди паёмҳо/рӯз</p>
              <input type="number" value={row.max_messages_per_day ?? ""} onChange={e => patch(row.id, { max_messages_per_day: e.target.value ? Number(e.target.value) : null })}
                className="w-full text-xs rounded-lg border px-2 py-1.5 bg-transparent" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} placeholder="беохир" />
            </div>
            <div>
              <p className="text-xs mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳадди токенҳо/рӯз</p>
              <input type="number" value={row.max_tokens_per_day ?? ""} onChange={e => patch(row.id, { max_tokens_per_day: e.target.value ? Number(e.target.value) : null })}
                className="w-full text-xs rounded-lg border px-2 py-1.5 bg-transparent" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} placeholder="беохир" />
            </div>
            <div>
              <p className="text-xs mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>Доираи дидан</p>
              <select value={row.data_visibility} onChange={e => patch(row.id, { data_visibility: e.target.value })}
                className="w-full text-xs rounded-lg border px-2 py-1.5 bg-transparent" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>
                <option value="own">own</option><option value="department">department</option><option value="all">all</option>
              </select>
            </div>
          </div>
          <button onClick={() => save(row)} disabled={saving === row.id}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg font-semibold mt-3 disabled:opacity-50" style={{ background: "hsl(var(--primary))", color: "#fff" }}>
            {saving === row.id ? <Loader2 size={11} className="animate-spin" /> : <Save size={11} />}Захира
          </button>
        </SectionCard>
      ))}
      </div>
    </div>
  );
}
