import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { History, Phone, Calendar, FileText } from "lucide-react";
import { useDormApplicationHistory, type DormApplicationRow } from "./useRectorDormitoryData";

const PRIMARY = "hsl(243 75% 59%)";
const GOOD = "hsl(160 84% 30%)", WARN = "hsl(38 92% 40%)", BAD = "hsl(0 84% 48%)";

const STATUS_LABEL: Record<string, { label: string; tone: string }> = {
  submitted: { label: "Пешниҳодшуда", tone: PRIMARY }, under_review: { label: "Дар баррасӣ", tone: WARN },
  approved: { label: "Тасдиқшуда", tone: GOOD }, rejected: { label: "Радшуда", tone: BAD },
  waitlisted: { label: "Дар навбат", tone: "hsl(263 70% 55%)" }, allocated: { label: "Тақсимшуда", tone: GOOD },
};

export default function ApplicationDetailDialog({ open, onOpenChange, application, reviewerName }: {
  open: boolean; onOpenChange: (o: boolean) => void; application: DormApplicationRow | null; reviewerName: string | null;
}) {
  const { data: history = [], isLoading: historyLoading } = useDormApplicationHistory(application?.id ?? null);
  if (!application) return null;
  const s = STATUS_LABEL[application.status] ?? { label: application.status, tone: "hsl(var(--muted-foreground))" };
  const name = `${application.student?.profile?.last_name ?? ""} ${application.student?.profile?.first_name ?? ""}`.trim() || "—";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><FileText className="h-4 w-4" style={{ color: PRIMARY }} />{name}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10.5px] font-semibold px-2.5 py-1 rounded-lg" style={{ background: "hsl(var(--muted)/0.8)", color: "hsl(var(--muted-foreground))" }}>{application.student?.student_id_number ?? "—"}</span>
            <span className="text-[10.5px] font-semibold px-2.5 py-1 rounded-lg" style={{ background: "hsl(var(--muted)/0.8)", color: "hsl(var(--muted-foreground))" }}>{application.student?.group?.name ?? "—"}</span>
            <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-lg" style={{ background: s.tone + "18", color: s.tone }}>{s.label}</span>
          </div>

          {application.phone && <p className="text-[12px] flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}><Phone className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />{application.phone}</p>}
          {application.desired_start_date && <p className="text-[12px] flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}><Calendar className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />Санаи дилхоҳ: {new Date(application.desired_start_date).toLocaleDateString("tg-TJ")}</p>}
          {application.preferred_room_type && <p className="text-[12px]" style={{ color: "hsl(var(--foreground))" }}>Навъи ҳуҷраи дилхоҳ: {application.preferred_room_type}</p>}

          {application.reason && (
            <div className="rounded-lg p-3" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
              <p className="text-[10px] font-bold uppercase mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>Сабаб</p>
              <p className="text-[12.5px]" style={{ color: "hsl(var(--foreground))" }}>{application.reason}</p>
            </div>
          )}

          {(application.reviewed_by || application.review_notes) && (
            <div className="rounded-lg p-3" style={{ background: PRIMARY + "0d", border: `1px solid ${PRIMARY}33` }}>
              <p className="text-[10px] font-bold uppercase mb-1" style={{ color: PRIMARY }}>Қарори охирин</p>
              {reviewerName && <p className="text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{reviewerName}{application.reviewed_at && ` · ${new Date(application.reviewed_at).toLocaleString("tg-TJ")}`}</p>}
              {application.review_notes && <p className="text-[12px] mt-1" style={{ color: "hsl(var(--foreground))" }}>{application.review_notes}</p>}
            </div>
          )}

          <div>
            <div className="flex items-center gap-2 mb-2">
              <History className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              <p className="text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Таърихи қарорҳо</p>
            </div>
            <p className="text-[10.5px] mb-2 italic" style={{ color: "hsl(var(--muted-foreground))" }}>Таърих аз санаи насби система сабт мешавад — тағйироти пешина барқарор намешаванд</p>
            {historyLoading ? (
              <p className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Боргирӣ...</p>
            ) : history.length === 0 ? (
              <p className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳанӯз тағйирот сабт нашудааст</p>
            ) : (
              <div className="space-y-1.5">
                {history.map(h => {
                  const from = h.old_status ? (STATUS_LABEL[h.old_status]?.label ?? h.old_status) : "—";
                  const to = STATUS_LABEL[h.new_status]?.label ?? h.new_status;
                  return (
                    <div key={h.id} className="flex items-center gap-2 px-3 py-2 rounded-lg text-[11.5px]" style={{ background: "hsl(var(--background))" }}>
                      <span style={{ color: "hsl(var(--muted-foreground))" }}>{from} →</span>
                      <span className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>{to}</span>
                      <span className="ml-auto text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>{new Date(h.changed_at).toLocaleString("tg-TJ")}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
