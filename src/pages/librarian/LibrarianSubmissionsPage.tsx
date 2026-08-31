import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Link } from "react-router-dom";
import { Inbox, CheckCircle, XCircle, Clock, FileText, ExternalLink, BookMarked } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const STATUS_MAP: Record<string, { label: string; color: string; bg: string }> = {
  pending:      { label: "Дар навбат", color: "hsl(38 84% 38%)",  bg: "hsl(38 92% 50% / 0.12)" },
  submitted:    { label: "Фиристода",  color: "hsl(38 84% 38%)",  bg: "hsl(38 92% 50% / 0.12)" },
  under_review: { label: "Дар кӯрас",  color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
  approved:     { label: "Тасдиқ",     color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
  rejected:     { label: "Рад",        color: "hsl(346 72% 42%)", bg: "hsl(346 78% 52% / 0.12)" },
};
const DEFAULT_STATUS = { label: "—", color: "hsl(var(--muted-foreground))", bg: "hsl(var(--muted))" };

const TABS: { value: "pending" | "approved" | "rejected" | "all"; label: string }[] = [
  { value: "pending",  label: "Дар навбат" },
  { value: "approved", label: "Тасдиқшуда" },
  { value: "rejected", label: "Радшуда" },
  { value: "all",      label: "Ҳамагӣ" },
];

export default function LibrarianSubmissionsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"all" | "pending" | "approved" | "rejected">("pending");
  const [dialog, setDialog] = useState<any>(null);
  const [note, setNote] = useState("");
  const [hoveredRow, setHoveredRow] = useState<string | null>(null);

  const { data: subs = [], isLoading } = useQuery({
    queryKey: ["librarian-submissions", tab],
    queryFn: async () => {
      let q = supabase
        .from("teacher_book_submissions")
        .select("*, teacher:profiles!teacher_book_submissions_teacher_id_fkey(first_name, last_name)")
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
    <div className="space-y-5 w-full">

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
            Фиристодаҳои омӯзгорон
          </h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            Кӯрас ва тасдиқи китобҳои омодакардаи омӯзгорон
          </p>
        </div>
        <Button variant="outline" size="sm" asChild className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
          <Link to="/librarian/catalog">
            <BookMarked className="h-3.5 w-3.5" /> Каталог
          </Link>
        </Button>
      </div>

      {/* Stat grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: Inbox,       label: "Ҳамагӣ",      value: counts.data?.total ?? "—",    color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
          { icon: Clock,       label: "Дар навбат",   value: counts.data?.pending ?? "—",  color: "hsl(38 84% 38%)",  bg: "hsl(38 92% 50% / 0.12)" },
          { icon: CheckCircle, label: "Тасдиқшуда",   value: counts.data?.approved ?? "—", color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
          { icon: XCircle,     label: "Радшуда",      value: counts.data?.rejected ?? "—", color: "hsl(346 72% 42%)", bg: "hsl(346 78% 52% / 0.12)" },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {TABS.map((t) => {
          const isOn = tab === t.value;
          return (
            <button key={t.value} type="button" onClick={() => setTab(t.value)}
              className="text-[11.5px] font-semibold px-3 py-1.5 rounded-lg transition-colors"
              style={isOn
                ? { background: "hsl(var(--muted))", color: "hsl(var(--foreground))", border: "1px solid hsl(var(--border))" }
                : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
              {t.label}{t.value === "pending" && counts.data ? ` (${counts.data.pending})` : ""}
            </button>
          );
        })}
      </div>

      {/* List */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        {isLoading ? (
          <div className="py-10 text-center text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Боркунӣ...</div>
        ) : subs.length === 0 ? (
          <div className="py-10 text-center text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Фиристода нест</div>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[720px]">
              {/* Header row */}
              <div className="grid items-center gap-3 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide"
                style={{ gridTemplateColumns: "36px minmax(0,1fr) 170px 120px 96px 150px", borderBottom: "1px solid hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>
                <div>№</div>
                <div>Унвон</div>
                <div>Омӯзгор</div>
                <div>Ҳолат</div>
                <div>Сана</div>
                <div className="text-right">Амал</div>
              </div>

              {/* Rows */}
              <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
                {(subs as any[]).map((s, i) => {
                  const st = STATUS_MAP[s.status] ?? DEFAULT_STATUS;
                  const canReview = ["pending", "submitted", "under_review"].includes(s.status);
                  return (
                    <div key={s.id}
                      className="grid items-center gap-3 px-4 py-3 text-[13px] transition-colors"
                      style={{
                        gridTemplateColumns: "36px minmax(0,1fr) 170px 120px 96px 150px",
                        background: hoveredRow === s.id ? "hsl(var(--accent)/0.4)" : "transparent",
                      }}
                      onMouseEnter={() => setHoveredRow(s.id)}
                      onMouseLeave={() => setHoveredRow(null)}
                    >
                      <div className="text-[12px] tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>{i + 1}</div>
                      <div className="min-w-0">
                        <div className="font-medium truncate" style={{ color: "hsl(var(--foreground))" }}>{s.title}</div>
                        {s.author && <div className="text-[11.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{s.author}</div>}
                      </div>
                      <div className="truncate" style={{ color: "hsl(var(--foreground))" }}>{s.teacher?.last_name} {s.teacher?.first_name}</div>
                      <div>
                        <span className="inline-flex items-center text-[10.5px] font-semibold px-2 py-0.5 rounded-lg"
                          style={{ background: st.bg, color: st.color }}>
                          {st.label}
                        </span>
                      </div>
                      <div className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {new Date(s.created_at).toLocaleDateString("tg-TJ")}
                      </div>
                      <div className="flex items-center justify-end gap-1.5">
                        {s.file_url && (
                          <a href={s.file_url} target="_blank" rel="noreferrer"
                             className="inline-flex items-center text-[11px] font-semibold px-2.5 py-1 rounded-lg transition-colors"
                             style={{ background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }}>
                            <ExternalLink className="h-3 w-3 mr-1" /> Файл
                          </a>
                        )}
                        {canReview && (
                          <button
                            onClick={() => setDialog(s)}
                            className="inline-flex items-center text-[11px] font-semibold px-2.5 py-1 rounded-lg transition-colors"
                            style={{ background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}>
                            <FileText className="h-3 w-3 mr-1" /> Кӯрас
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Review dialog */}
      <Dialog open={!!dialog} onOpenChange={(o) => { if (!o) { setDialog(null); setNote(""); } }}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl"
                style={{ background: "hsl(217 91% 60% / 0.12)" }}>
                <FileText className="h-5 w-5" style={{ color: "hsl(217 80% 48%)" }} />
              </div>
              <DialogTitle className="text-[15px] font-bold">Кӯраси фиристода</DialogTitle>
            </div>
          </DialogHeader>
          {dialog && (
            <div className="p-6 space-y-4 text-[13px]">
              <div className="rounded-xl p-3" style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--muted)/0.5)" }}>
                <div className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>{dialog.title}</div>
                {dialog.author && <div className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{dialog.author}</div>}
                {dialog.description && <p className="mt-2 text-[12.5px]" style={{ color: "hsl(var(--foreground))" }}>{dialog.description}</p>}
                {dialog.file_url && (
                  <a href={dialog.file_url} target="_blank" rel="noreferrer"
                     className="mt-2 inline-flex items-center text-[12px] hover:underline"
                     style={{ color: "hsl(217 80% 48%)" }}>
                    <ExternalLink className="h-3 w-3 mr-1" /> Кушодани файл
                  </a>
                )}
              </div>
              <div className="space-y-1.5">
                <label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Шарҳи кӯрас (ихтиёрӣ)</label>
                <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} className="rounded-xl text-[13px]" />
              </div>
            </div>
          )}
          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => { setDialog(null); setNote(""); }} className="rounded-xl text-[13px]">Бекор</Button>
            <Button variant="destructive" disabled={review.isPending} className="rounded-xl text-[13px] gap-1.5"
                    onClick={() => review.mutate({ id: dialog.id, status: "rejected" })}>
              <XCircle className="h-4 w-4" /> Рад кардан
            </Button>
            <Button disabled={review.isPending} className="rounded-xl text-[13px] gap-1.5 flex-1"
                    style={{ background: "hsl(160 68% 30%)", color: "#fff" }}
                    onClick={() => review.mutate({ id: dialog.id, status: "approved" })}>
              <CheckCircle className="h-4 w-4" /> Тасдиқ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
