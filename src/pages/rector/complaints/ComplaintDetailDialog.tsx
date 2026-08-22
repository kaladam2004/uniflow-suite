import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Paperclip, Lock, MessageSquare, UserCog } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useComplaintReplies, type ComplaintRow, type HandlerCandidate, daysSince } from "./useRectorComplaintsData";

const PRIMARY = "hsl(243 75% 59%)";
const GOOD = "hsl(160 84% 30%)", WARN = "hsl(38 92% 40%)", BAD = "hsl(0 84% 48%)";

const CATEGORY_LABEL: Record<string, string> = { academic: "Академӣ", dormitory: "Хобгоҳ", library: "Китобхона", discipline: "Интизом", other: "Дигар" };
const STATUS_LABEL: Record<string, { label: string; tone: string }> = {
  submitted: { label: "Пешниҳодшуда", tone: PRIMARY }, in_review: { label: "Дар баррасӣ", tone: WARN },
  resolved: { label: "Ҳалшуда", tone: GOOD }, rejected: { label: "Радшуда", tone: BAD },
};

function slaBadge(dueDate: string | null, status: string) {
  if (!dueDate || status === "resolved" || status === "rejected") return null;
  const hoursLeft = (new Date(dueDate).getTime() - Date.now()) / (1000 * 60 * 60);
  if (hoursLeft < 0) return { label: "Гузашта аз мӯҳлат", tone: BAD };
  if (hoursLeft <= 48) return { label: "Мӯҳлат наздик", tone: WARN };
  return { label: "Дар мӯҳлат", tone: GOOD };
}

export default function ComplaintDetailDialog({
  open, onOpenChange, complaint, personName, candidates, onAssign, onStatusChange, onAddNote, assignBusy, statusBusy, noteBusy,
}: {
  open: boolean; onOpenChange: (o: boolean) => void; complaint: ComplaintRow | null;
  personName: (userId: string | null) => string | null; candidates: HandlerCandidate[];
  onAssign: (userId: string | null) => void; onStatusChange: (status: string) => void; onAddNote: (body: string) => void;
  assignBusy: boolean; statusBusy: boolean; noteBusy: boolean;
}) {
  const { data: replies = [], isLoading: repliesLoading } = useComplaintReplies(complaint?.id ?? null);
  const [note, setNote] = useState("");
  const [signedUrl, setSignedUrl] = useState<string | null>(null);

  if (!complaint) return null;
  const s = STATUS_LABEL[complaint.status] ?? { label: complaint.status, tone: "hsl(var(--muted-foreground))" };
  const sla = slaBadge(complaint.due_date, complaint.status);
  const submitterName = personName(complaint.submitter_id) ?? "—";
  const assignedName = personName(complaint.assigned_to);

  const openAttachment = async () => {
    if (!complaint.attachment_url) return;
    if (signedUrl) { window.open(signedUrl, "_blank"); return; }
    const { data, error } = await supabase.storage.from("complaint-attachments").createSignedUrl(complaint.attachment_url, 3600);
    if (error || !data) { toast.error("Замима боз нашуд"); return; }
    setSignedUrl(data.signedUrl);
    window.open(data.signedUrl, "_blank");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><MessageSquare className="h-4 w-4" style={{ color: PRIMARY }} />{complaint.subject}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10.5px] font-semibold px-2.5 py-1 rounded-lg" style={{ background: "hsl(var(--muted)/0.8)", color: "hsl(var(--muted-foreground))" }}>{submitterName}</span>
            <span className="text-[10.5px] font-semibold px-2.5 py-1 rounded-lg" style={{ background: "hsl(var(--muted)/0.8)", color: "hsl(var(--muted-foreground))" }}>{CATEGORY_LABEL[complaint.category] ?? complaint.category}</span>
            <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-lg" style={{ background: s.tone + "18", color: s.tone }}>{s.label}</span>
            {sla && <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-lg" style={{ background: sla.tone + "18", color: sla.tone }}>{sla.label}</span>}
            <span className="text-[10px] ml-auto" style={{ color: "hsl(var(--muted-foreground))" }}>{daysSince(complaint.created_at)} рӯз пеш</span>
          </div>

          <div className="rounded-lg p-3" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
            <p className="text-[12.5px]" style={{ color: "hsl(var(--foreground))" }}>{complaint.description}</p>
          </div>

          {complaint.attachment_url && (
            <button onClick={openAttachment} className="flex items-center gap-2 px-3 py-2 rounded-lg text-[12px] font-semibold" style={{ background: PRIMARY + "14", color: PRIMARY }}>
              <Paperclip className="h-3.5 w-3.5" />{complaint.attachment_name ?? "Замима"}
            </button>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-[9.5px] font-semibold mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>Масъули иҷрокунанда</p>
              <Select value={complaint.assigned_to ?? "__none__"} onValueChange={v => onAssign(v === "__none__" ? null : v)} disabled={assignBusy}>
                <SelectTrigger className="h-9 rounded-lg text-[12px]"><SelectValue placeholder="Таъин нашудааст" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Таъин нашудааст</SelectItem>
                  {candidates.map(c => <SelectItem key={c.user_id} value={c.user_id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
              {assignedName && <p className="text-[10px] mt-1 flex items-center gap-1" style={{ color: GOOD }}><UserCog className="h-3 w-3" />{assignedName}</p>}
            </div>
            <div>
              <p className="text-[9.5px] font-semibold mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳолат</p>
              <Select value={complaint.status} onValueChange={onStatusChange} disabled={statusBusy}>
                <SelectTrigger className="h-9 rounded-lg text-[12px]"><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(STATUS_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <p className="text-[12px] font-bold mb-2" style={{ color: "hsl(var(--foreground))" }}>Риштаи ҷавобҳо</p>
            {repliesLoading ? (
              <p className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Боргирӣ...</p>
            ) : replies.length === 0 ? (
              <p className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳанӯз ҷавобе нест</p>
            ) : (
              <div className="space-y-1.5 max-h-52 overflow-y-auto">
                {replies.map(r => (
                  <div key={r.id} className="px-3 py-2 rounded-lg text-[12px]" style={{ background: r.is_internal_note ? WARN + "0f" : "hsl(var(--background))", border: r.is_internal_note ? `1px solid ${WARN}33` : "1px solid hsl(var(--border))" }}>
                    <div className="flex items-center gap-1.5 mb-1">
                      {r.is_internal_note && <Lock className="h-3 w-3" style={{ color: WARN }} />}
                      <span className="text-[10px] font-bold" style={{ color: r.is_internal_note ? WARN : "hsl(var(--muted-foreground))" }}>{personName(r.author_id) ?? "—"}{r.is_internal_note ? " · қайди дохилӣ" : ""}</span>
                      <span className="text-[9.5px] ml-auto" style={{ color: "hsl(var(--muted-foreground))" }}>{new Date(r.created_at).toLocaleString("tg-TJ")}</span>
                    </div>
                    <p style={{ color: "hsl(var(--foreground))" }}>{r.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-end gap-2">
            <textarea value={note} onChange={e => setNote(e.target.value)} placeholder="Қайди дохилӣ (submitter намебинад)..." rows={2} className="flex-1 px-3 py-2 rounded-lg text-[12px] resize-none" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
            <button onClick={() => { if (note.trim()) { onAddNote(note.trim()); setNote(""); } }} disabled={noteBusy || !note.trim()} className="h-9 px-3.5 rounded-lg text-[12px] font-bold flex items-center gap-1.5 disabled:opacity-50" style={{ background: WARN, color: "white" }}>
              <Lock className="h-3.5 w-3.5" />Қайди дохилӣ
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
