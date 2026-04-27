import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Link } from "react-router-dom";
import { Inbox, CheckCircle, XCircle, Clock, FileText, ExternalLink, Sparkles, BookMarked } from "lucide-react";
import { SmartCard, SmartStatCard, SmartBadge } from "@/components/smart";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

const STATUS_MAP: Record<string, { label: string; variant: "info" | "success" | "warn" | "danger" | "neutral" }> = {
  pending:      { label: "Дар навбат", variant: "warn" },
  submitted:    { label: "Фиристода",  variant: "warn" },
  under_review: { label: "Дар кӯрас",  variant: "info" },
  approved:     { label: "Тасдиқ",     variant: "success" },
  rejected:     { label: "Рад",        variant: "danger" },
};

export default function LibrarianSubmissionsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"all" | "pending" | "approved" | "rejected">("pending");
  const [dialog, setDialog] = useState<any>(null);
  const [note, setNote] = useState("");

  const { data: subs = [], isLoading } = useQuery({
    queryKey: ["librarian-submissions", tab],
    queryFn: async () => {
      let q = supabase
        .from("teacher_book_submissions")
        .select("*, teacher:profiles!teacher_book_submissions_teacher_id_fkey(first_name, last_name), category:book_categories(name_tg)")
        .order("created_at", { ascending: false });
      if (tab === "pending") q = q.in("status", ["pending", "submitted", "under_review"] as any);
      if (tab === "approved") q = q.eq("status", "approved");
      if (tab === "rejected") q = q.eq("status", "rejected");
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  const counts = useQuery({
    queryKey: ["librarian-sub-counts"],
    queryFn: async () => {
      const { data } = await supabase.from("teacher_book_submissions").select("status");
      const all = data ?? [];
      return {
        total: all.length,
        pending: all.filter((s: any) => ["pending", "submitted", "under_review"].includes(s.status)).length,
        approved: all.filter((s: any) => s.status === "approved").length,
        rejected: all.filter((s: any) => s.status === "rejected").length,
      };
    },
  });

  const review = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "approved" | "rejected" }) => {
      const { error } = await supabase
        .from("teacher_book_submissions")
        .update({ status, review_notes: note || null, reviewed_by: user!.id, reviewed_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["librarian-submissions"] });
      qc.invalidateQueries({ queryKey: ["librarian-sub-counts"] });
      qc.invalidateQueries({ queryKey: ["librarian-overview"] });
      setDialog(null); setNote("");
      toast.success("Қарор сабт шуд");
    },
    onError: (e: any) => toast.error(e.message || "Хато"),
  });

  return (
    <div className="space-y-5">
      <div className="smart-card relative overflow-hidden bg-gradient-to-r from-[hsl(var(--sm-navy))] to-[hsl(var(--sm-navy-soft))] text-white">
        <div className="relative z-10 p-6 flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider opacity-80">
              <Sparkles className="h-3.5 w-3.5" /> Китобхона · Фиристодаҳо
            </div>
            <h2 className="mt-1 text-2xl font-bold">Фиристодаҳои омӯзгорон</h2>
            <p className="text-sm opacity-80 mt-1">Кӯрас ва тасдиқи китобҳои омодакардаи омӯзгорон</p>
          </div>
          <Link to="/librarian/catalog" className="smart-pill bg-white/10 hover:bg-white/20 text-white border-white/20">
            <BookMarked className="h-3.5 w-3.5 mr-1" /> Каталог
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SmartStatCard label="Ҳамагӣ" value={counts.data?.total ?? "—"} icon={Inbox} tone="blue" />
        <SmartStatCard label="Дар навбат" value={counts.data?.pending ?? "—"} icon={Clock} tone="amber" />
        <SmartStatCard label="Тасдиқшуда" value={counts.data?.approved ?? "—"} icon={CheckCircle} tone="green" />
        <SmartStatCard label="Радшуда" value={counts.data?.rejected ?? "—"} icon={XCircle} tone="rose" />
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
        <TabsList>
          <TabsTrigger value="pending">Дар навбат {counts.data ? `(${counts.data.pending})` : ""}</TabsTrigger>
          <TabsTrigger value="approved">Тасдиқшуда</TabsTrigger>
          <TabsTrigger value="rejected">Радшуда</TabsTrigger>
          <TabsTrigger value="all">Ҳамагӣ</TabsTrigger>
        </TabsList>
      </Tabs>

      <SmartCard title="Рӯйхати фиристодаҳо" number="01" flush>
        {isLoading ? (
          <div className="py-10 text-center text-[12.5px] text-[hsl(var(--sm-text-muted))]">Боркунӣ...</div>
        ) : subs.length === 0 ? (
          <div className="py-10 text-center text-[12.5px] text-[hsl(var(--sm-text-muted))]">Фиристода нест</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="smart-table">
              <thead>
                <tr>
                  <th style={{ width: 40 }}>№</th>
                  <th>Унвон</th>
                  <th>Омӯзгор</th>
                  <th>Категория</th>
                  <th>Ҳолат</th>
                  <th>Сана</th>
                  <th style={{ width: 140 }} className="text-right">Амал</th>
                </tr>
              </thead>
              <tbody>
                {(subs as any[]).map((s, i) => {
                  const st = STATUS_MAP[s.status] ?? { label: s.status, variant: "neutral" as const };
                  const canReview = ["pending", "submitted", "under_review"].includes(s.status);
                  return (
                    <tr key={s.id}>
                      <td className="text-[hsl(var(--sm-text-muted))]">{i + 1}</td>
                      <td>
                        <div className="font-medium">{s.title}</div>
                        {s.author && <div className="text-[11.5px] text-[hsl(var(--sm-text-muted))]">{s.author}</div>}
                      </td>
                      <td>{s.teacher?.last_name} {s.teacher?.first_name}</td>
                      <td>{s.category?.name_tg || "—"}</td>
                      <td><SmartBadge variant={st.variant}>{st.label}</SmartBadge></td>
                      <td className="text-[11.5px] text-[hsl(var(--sm-text-muted))]">
                        {new Date(s.created_at).toLocaleDateString("tg-TJ")}
                      </td>
                      <td className="text-right">
                        <div className="inline-flex gap-1">
                          {s.file_url && (
                            <a href={s.file_url} target="_blank" rel="noreferrer"
                               className="smart-pill bg-[hsl(var(--sm-blue-soft))] text-[hsl(var(--sm-blue))] border-transparent">
                              <ExternalLink className="h-3 w-3 mr-1" /> Файл
                            </a>
                          )}
                          {canReview && (
                            <button
                              onClick={() => setDialog(s)}
                              className="smart-pill bg-[hsl(var(--sm-navy))] text-white border-transparent">
                              <FileText className="h-3 w-3 mr-1" /> Кӯрас
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SmartCard>

      {/* Review dialog */}
      <Dialog open={!!dialog} onOpenChange={(o) => { if (!o) { setDialog(null); setNote(""); } }}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader><DialogTitle>Кӯраси фиристода</DialogTitle></DialogHeader>
          {dialog && (
            <div className="space-y-3 text-[13px]">
              <div className="rounded-xl border border-[hsl(var(--sm-border))] p-3 bg-[hsl(var(--sm-bg-soft))]">
                <div className="font-semibold">{dialog.title}</div>
                {dialog.author && <div className="text-[hsl(var(--sm-text-muted))] text-[12px]">{dialog.author}</div>}
                {dialog.description && <p className="mt-2 text-[12.5px]">{dialog.description}</p>}
                {dialog.file_url && (
                  <a href={dialog.file_url} target="_blank" rel="noreferrer"
                     className="mt-2 inline-flex items-center text-[hsl(var(--sm-blue))] text-[12px] hover:underline">
                    <ExternalLink className="h-3 w-3 mr-1" /> Кушодани файл
                  </a>
                )}
              </div>
              <div>
                <label className="text-[12px] text-[hsl(var(--sm-text-muted))]">Шарҳи кӯрас (ихтиёрӣ)</label>
                <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1" />
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => { setDialog(null); setNote(""); }}>Бекор</Button>
            <Button variant="destructive" disabled={review.isPending}
                    onClick={() => review.mutate({ id: dialog.id, status: "rejected" })}>
              <XCircle className="h-4 w-4 mr-1" /> Рад кардан
            </Button>
            <Button className="bg-[hsl(var(--sm-green))] hover:bg-[hsl(var(--sm-green))]/90 text-white"
                    disabled={review.isPending}
                    onClick={() => review.mutate({ id: dialog.id, status: "approved" })}>
              <CheckCircle className="h-4 w-4 mr-1" /> Тасдиқ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
