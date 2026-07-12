import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { Loader2, Play, Save, Code2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AGENTS } from "../registry/agents";
import { fetchPromptVersions, saveDraftPromptVersion, logOpsAudit, type PromptVersionRow } from "../lib/api";
import { SectionCard, Loading, Badge, Empty } from "./shared";

const TEST_PAYLOADS: Record<string, string> = {
  "ai-chat": JSON.stringify({ message: "Салом, ту кистӣ?", mode: "general" }, null, 2),
  "ai-assistant": JSON.stringify({ question: "Ман чанд донишҷӯ дорам?" }, null, 2),
  "library-chat": JSON.stringify({ question: "Ин китоб дар бораи чист?" }, null, 2),
};

export function PromptsTab() {
  const [versions, setVersions] = useState<PromptVersionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFn, setSelectedFn] = useState(AGENTS[0].functionName);
  const [payload, setPayload] = useState(TEST_PAYLOADS["ai-chat"]);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; body: unknown; ms: number } | null>(null);
  const [draftName, setDraftName] = useState<Record<string, string>>({});
  const [draftText, setDraftText] = useState<Record<string, string>>({});
  const [showDraftFor, setShowDraftFor] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try { setVersions(await fetchPromptVersions()); }
    catch { setVersions([]); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const grouped = versions.reduce<Record<string, PromptVersionRow[]>>((acc, v) => {
    (acc[v.function_name] ??= []).push(v);
    return acc;
  }, {});

  const runTest = async () => {
    setTesting(true);
    setTestResult(null);
    const t0 = Date.now();
    try {
      let body: unknown;
      try { body = JSON.parse(payload); } catch { body = {}; }
      const { data, error } = await supabase.functions.invoke(selectedFn, { body: body as Record<string, unknown> });
      setTestResult({ ok: !error, body: error ?? data, ms: Date.now() - t0 });
      await logOpsAudit("ai_playground_test", null, { function_name: selectedFn, ok: !error, ms: Date.now() - t0 });
    } catch (err) {
      setTestResult({ ok: false, body: err instanceof Error ? err.message : "Хато", ms: Date.now() - t0 });
    } finally {
      setTesting(false);
    }
  };

  const saveDraft = async (functionName: string, promptKey: string) => {
    const name = draftName[`${functionName}:${promptKey}`]?.trim();
    const text = draftText[`${functionName}:${promptKey}`]?.trim();
    if (!name || !text) { toast.error("Ном ва матн лозим аст"); return; }
    try {
      await saveDraftPromptVersion({ function_name: functionName, prompt_key: promptKey, version_label: name, prompt_text: text });
      toast.success("Пешнависи нав захира шуд");
      setShowDraftFor(null);
      refresh();
    } catch (err) {
      toast.error(`Хато: ${err instanceof Error ? err.message : "Номаълум"}`);
    }
  };

  return (
    <div className="p-6 w-full space-y-5">
      <SectionCard title="Test Console / Prompt Playground" subtitle="Даъвати воқеии функсия — на симулятсия. Натиҷа воқеан ба ai_logs сабт мешавад.">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2">
            <select value={selectedFn} onChange={e => { setSelectedFn(e.target.value); setPayload(TEST_PAYLOADS[e.target.value] ?? "{}"); }}
              className="w-full text-xs rounded-lg border px-2.5 py-2 bg-transparent" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>
              {AGENTS.filter(a => a.isAi).map(a => <option key={a.functionName} value={a.functionName}>{a.functionName} — {a.label}</option>)}
            </select>
            <textarea value={payload} onChange={e => setPayload(e.target.value)} rows={7}
              className="w-full text-xs rounded-lg border px-2.5 py-2 bg-transparent font-mono" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} />
            <button onClick={runTest} disabled={testing}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold disabled:opacity-50" style={{ background: "hsl(var(--primary))", color: "#fff" }}>
              {testing ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />}Иҷро кардан
            </button>
          </div>
          <div>
            {testResult ? (
              <div className="rounded-lg border p-3 h-full max-h-72 overflow-y-auto" style={{ borderColor: testResult.ok ? "hsl(160 84% 39%)" : "hsl(347 89% 61%)" }}>
                <p className="text-xs mb-1" style={{ color: testResult.ok ? "hsl(160 84% 39%)" : "hsl(347 89% 61%)" }}>
                  {testResult.ok ? "Муваффақ" : "Хато"} · {testResult.ms} мс
                </p>
                <pre className="text-xs whitespace-pre-wrap font-mono" style={{ color: "hsl(var(--foreground))" }}>{JSON.stringify(testResult.body, null, 2)}</pre>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed h-full min-h-[140px] flex items-center justify-center" style={{ borderColor: "hsl(var(--border))" }}>
                <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>Натиҷа дар ин ҷо пайдо мешавад</p>
              </div>
            )}
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Prompt-ҳо" subtitle="Феҳристи фаъол (дар код сахт танзимшуда) — версияи нав барои муқоиса захира кунед">
        {loading ? <Loading /> : Object.keys(grouped).length === 0 ? <Empty text="ai_prompt_versions холист — миграцияро иҷро кунед" /> : (
          <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-4">
            {Object.entries(grouped).map(([fn, list]) => (
              <div key={fn}>
                <p className="text-xs font-semibold mb-1.5 font-mono" style={{ color: "hsl(var(--foreground))" }}>{fn}</p>
                <div className="space-y-2">
                  {list.map(v => {
                    const dk = `${v.function_name}:${v.prompt_key}`;
                    return (
                      <div key={v.id} className="rounded-lg border p-3" style={{ borderColor: "hsl(var(--border))" }}>
                        <div className="flex items-center gap-2 mb-1.5">
                          <Code2 size={11} style={{ color: "hsl(var(--muted-foreground))" }} />
                          <span className="text-xs font-mono flex-1" style={{ color: "hsl(var(--foreground))" }}>{v.prompt_key}</span>
                          <Badge color={v.is_active_in_code ? "hsl(160 84% 39%)" : "hsl(38 92% 50%)"}>{v.version_label}</Badge>
                          {v.is_active_in_code && <Badge color="hsl(var(--muted-foreground))">фаъол — дар код</Badge>}
                        </div>
                        <pre className="text-xs whitespace-pre-wrap font-mono max-h-32 overflow-y-auto" style={{ color: "hsl(var(--muted-foreground))" }}>{v.prompt_text}</pre>
                        {v.notes && <p className="text-xs mt-1 italic" style={{ color: "hsl(var(--muted-foreground))", fontSize: 10 }}>{v.notes}</p>}
                        {showDraftFor === dk ? (
                          <div className="mt-2 space-y-1.5">
                            <input value={draftName[dk] ?? ""} onChange={e => setDraftName(d => ({ ...d, [dk]: e.target.value }))} placeholder="Номи версия (масалан v2-draft)"
                              className="w-full text-xs rounded-lg border px-2 py-1.5 bg-transparent" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} />
                            <textarea value={draftText[dk] ?? v.prompt_text} onChange={e => setDraftText(d => ({ ...d, [dk]: e.target.value }))} rows={4}
                              className="w-full text-xs rounded-lg border px-2 py-1.5 bg-transparent font-mono" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} />
                            <div className="flex gap-1.5">
                              <button onClick={() => saveDraft(v.function_name, v.prompt_key)} className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg font-semibold" style={{ background: "hsl(var(--primary))", color: "#fff" }}>
                                <Save size={10} />Захира
                              </button>
                              <button onClick={() => setShowDraftFor(null)} className="text-xs px-2 py-1 rounded-lg border" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>Бекор</button>
                            </div>
                          </div>
                        ) : (
                          <button onClick={() => setShowDraftFor(dk)} className="text-xs mt-2" style={{ color: "hsl(var(--primary))" }}>+ Версияи нав</button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
