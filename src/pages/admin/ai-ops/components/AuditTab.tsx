import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Download, Upload, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { fetchAiAuditLogs, fetchAiConfig, fetchAiRoleAccess, fetchKnowledgeBase, fetchPromptVersions, logOpsAudit } from "../lib/api";
import { jsonBlob, triggerDownload } from "@/pages/admin/data-exchange/lib/generators";
import { SectionCard, Loading, Empty, fmtDate } from "./shared";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fromTable(table: string) { return (supabase as any).from(table); }

export function AuditTab() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [logs, setLogs] = useState<any[] | null>(null);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);

  useEffect(() => { fetchAiAuditLogs(80).then(setLogs).catch(() => setLogs([])); }, []);

  const exportConfig = async () => {
    setExporting(true);
    try {
      const [config, roleAccess, kb, prompts] = await Promise.all([
        fetchAiConfig(), fetchAiRoleAccess(), fetchKnowledgeBase(), fetchPromptVersions(),
      ]);
      const bundle = { exported_at: new Date().toISOString(), ai_config: config, ai_role_access: roleAccess, chat_knowledge_base: kb, ai_prompt_versions: prompts };
      triggerDownload(jsonBlob([bundle as unknown as Record<string, unknown>]), `smartums_ai_config_${new Date().toISOString().slice(0, 10)}.json`);
      await logOpsAudit("ai_config_exported", null, { tables: ["ai_config", "ai_role_access", "chat_knowledge_base", "ai_prompt_versions"] });
      toast.success("Конфигуратсия содир шуд");
    } catch (err) {
      toast.error(`Хато: ${err instanceof Error ? err.message : "Номаълум"}`);
    } finally {
      setExporting(false);
    }
  };

  const importConfig = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImporting(true);
    const reader = new FileReader();
    reader.onload = async ev => {
      try {
        const parsed = JSON.parse(String(ev.target?.result));
        const bundle = Array.isArray(parsed) ? parsed[0] : parsed;
        let n = 0;
        if (Array.isArray(bundle.ai_role_access)) {
          for (const row of bundle.ai_role_access) {
            const { id, ...patch } = row;
            if (id) { await fromTable("ai_role_access").update(patch).eq("id", id); n++; }
          }
        }
        if (Array.isArray(bundle.chat_knowledge_base)) {
          for (const row of bundle.chat_knowledge_base) {
            const { id, ...rest } = row;
            await fromTable("chat_knowledge_base").upsert(id ? { id, ...rest } : rest);
            n++;
          }
        }
        await logOpsAudit("ai_config_imported", null, { rows_applied: n });
        toast.success(`${n} сабт татбиқ шуд`);
      } catch (err) {
        toast.error(`Файл нодуруст аст: ${err instanceof Error ? err.message : "Номаълум"}`);
      } finally {
        setImporting(false);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="p-6 w-full space-y-5">
      <SectionCard title="Содирот / Воридоти конфигуратсияи AI" subtitle="ai_config, ai_role_access, chat_knowledge_base, ai_prompt_versions ҳамчун як бастаи JSON">
        <div className="flex gap-2">
          <button onClick={exportConfig} disabled={exporting} className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg font-semibold disabled:opacity-50" style={{ background: "hsl(var(--primary))", color: "#fff" }}>
            {exporting ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}Содирот (JSON)
          </button>
          <label className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg border cursor-pointer" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>
            {importing ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}Воридот
            <input type="file" accept=".json" className="hidden" onChange={importConfig} disabled={importing} />
          </label>
        </div>
        <p className="text-xs mt-2" style={{ color: "hsl(var(--muted-foreground))" }}>
          Воридот танҳо ai_role_access (аз рӯи id, update) ва chat_knowledge_base (upsert)-ро татбиқ мекунад — ai_config ва ai_prompt_versions танҳо барои назорат содир мешаванд.
        </p>
      </SectionCard>

      <SectionCard title="Аудити амалиёти AI Ops" subtitle="audit_logs, entity_type=ai_ops">
        {logs === null ? <Loading /> : logs.length === 0 ? <Empty text="Ҳанӯз амалиёт нест" /> : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-1.5 max-h-96 overflow-y-auto">
            {logs.map(l => (
              <div key={l.id} className="flex items-center gap-2 text-xs px-2.5 py-1.5 rounded-lg" style={{ background: "hsl(var(--muted))" }}>
                <span className="font-mono" style={{ color: "hsl(var(--foreground))" }}>{l.action}</span>
                <span className="flex-1 truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{l.actor_email}</span>
                <span style={{ color: "hsl(var(--muted-foreground))" }}>{fmtDate(l.created_at)}</span>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
