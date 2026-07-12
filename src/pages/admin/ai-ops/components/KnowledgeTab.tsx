import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { Loader2, Plus, Trash2 } from "lucide-react";
import {
  fetchKnowledgeBase, createKnowledgeBaseEntry, deleteKnowledgeBaseEntry,
  fetchEmbeddingHealth, fetchRecentIngestionJobs, type KnowledgeBaseRow,
} from "../lib/api";
import { StatCard, SectionCard, Loading, Empty, Badge, fmtDate } from "./shared";

export function KnowledgeTab() {
  const [kb, setKb] = useState<KnowledgeBaseRow[]>([]);
  const [health, setHealth] = useState<{ totalChunks: number; missingEmbeddings: number; totalBooks: number; ingestingBooks: number } | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: "", content: "", category: "academic", language: "tg" });
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [k, h, j] = await Promise.all([
        fetchKnowledgeBase().catch(() => []),
        fetchEmbeddingHealth().catch(() => null),
        fetchRecentIngestionJobs(10).catch(() => []),
      ]);
      setKb(k); setHealth(h); setJobs(j);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const addEntry = async () => {
    if (!form.title.trim() || !form.content.trim()) { toast.error("Унвон ва мазмун лозим аст"); return; }
    setSaving(true);
    try {
      await createKnowledgeBaseEntry({ ...form, visible_to_roles: ["student", "teacher", "admin"] });
      toast.success("Дониш илова шуд");
      setForm({ title: "", content: "", category: "academic", language: "tg" });
      setShowForm(false);
      refresh();
    } catch (err) {
      toast.error(`Хато: ${err instanceof Error ? err.message : "Номаълум"}`);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    try { await deleteKnowledgeBaseEntry(id); toast.success("Нест шуд"); refresh(); }
    catch (err) { toast.error(`Хато: ${err instanceof Error ? err.message : "Номаълум"}`); }
  };

  if (loading) return <Loading />;

  return (
    <div className="p-6 w-full space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Порчаҳои китоб" value={String(health?.totalChunks ?? 0)} />
        <StatCard label="Бе embedding" value={String(health?.missingEmbeddings ?? 0)} color={health?.missingEmbeddings ? "hsl(38 92% 50%)" : undefined} />
        <StatCard label="Китобҳо" value={String(health?.totalBooks ?? 0)} />
        <StatCard label="Дар коркард" value={String(health?.ingestingBooks ?? 0)} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        <SectionCard title="Коркарди охирини китобҳо" subtitle="book_ingestion_jobs">
          {jobs.length === 0 ? <Empty text="Ҳанӯз коркарде нест" /> : (
            <div className="space-y-1.5">
              {jobs.map(j => (
                <div key={j.id} className="flex items-center gap-2 text-xs px-2 py-1.5 rounded-lg" style={{ background: "hsl(var(--muted))" }}>
                  <span className="flex-1 truncate" style={{ color: "hsl(var(--foreground))" }}>{j.book?.title ?? j.book_id}</span>
                  <Badge color={j.status === "completed" ? "hsl(160 84% 39%)" : j.status === "failed" ? "hsl(347 89% 61%)" : "hsl(38 92% 50%)"}>{j.status}</Badge>
                  <span style={{ color: "hsl(var(--muted-foreground))" }}>{j.chunks_processed}/{j.chunks_total}</span>
                  <span style={{ color: "hsl(var(--muted-foreground))" }}>{fmtDate(j.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard title="Пойгоҳи дониши AI (chat_knowledge_base)" subtitle="Феҳристи дониш барои AI-ҳо" actions={
          <button onClick={() => setShowForm(v => !v)} className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg font-semibold" style={{ background: "hsl(var(--primary))", color: "#fff" }}>
            <Plus size={11} />Илова
          </button>
        }>
          {showForm && (
            <div className="rounded-lg border p-3 mb-3 space-y-2" style={{ borderColor: "hsl(var(--border))" }}>
              <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Унвон"
                className="w-full text-xs rounded-lg border px-2 py-1.5 bg-transparent" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} />
              <textarea value={form.content} onChange={e => setForm(f => ({ ...f, content: e.target.value }))} placeholder="Мазмун" rows={3}
                className="w-full text-xs rounded-lg border px-2 py-1.5 bg-transparent" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} />
              <div className="flex gap-1.5">
                <button onClick={addEntry} disabled={saving} className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg font-semibold disabled:opacity-50" style={{ background: "hsl(var(--primary))", color: "#fff" }}>
                  {saving ? <Loader2 size={11} className="animate-spin" /> : <Plus size={11} />}Захира
                </button>
                <button onClick={() => setShowForm(false)} className="text-xs px-3 py-1.5 rounded-lg border" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>Бекор</button>
              </div>
            </div>
          )}
          {kb.length === 0 ? <Empty text="Пойгоҳи дониш холист" /> : (
            <div className="space-y-1.5">
              {kb.map(k => (
                <div key={k.id} className="flex items-start gap-2 text-xs px-2.5 py-2 rounded-lg" style={{ background: "hsl(var(--muted))" }}>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate" style={{ color: "hsl(var(--foreground))" }}>{k.title}</p>
                    <p className="truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{k.content}</p>
                  </div>
                  {k.category && <Badge color="hsl(var(--muted-foreground))">{k.category}</Badge>}
                  <button onClick={() => remove(k.id)}><Trash2 size={12} style={{ color: "hsl(347 89% 61%)" }} /></button>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
