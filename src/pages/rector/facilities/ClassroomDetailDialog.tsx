import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DoorOpen, Projector, MonitorSmartphone, Calendar } from "lucide-react";
import { WEEKDAY_LABEL, type ClassroomRow, type LessonSlotRow, type UpcomingExamRow } from "./useRectorAuditoriumsData";

const PRIMARY = "hsl(243 75% 59%)";
const GOOD = "hsl(160 84% 30%)", WARN = "hsl(38 92% 40%)", BAD = "hsl(0 84% 48%)";
const WEEKDAY_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat"];

const CONDITION_LABEL: Record<string, { label: string; tone: string }> = {
  good: { label: "Хуб", tone: GOOD }, needs_repair: { label: "Таъмирталаб", tone: WARN },
  under_repair: { label: "Дар таъмир", tone: WARN }, out_of_service: { label: "Ғайрифаъол", tone: BAD },
};

export default function ClassroomDetailDialog({ open, onOpenChange, room, lessons, exams }: {
  open: boolean; onOpenChange: (o: boolean) => void; room: ClassroomRow | null; lessons: LessonSlotRow[]; exams: UpcomingExamRow[];
}) {
  if (!room) return null;
  const cond = CONDITION_LABEL[room.condition] ?? { label: room.condition, tone: "hsl(var(--muted-foreground))" };
  const sorted = [...lessons].sort((a, b) => WEEKDAY_ORDER.indexOf(a.weekday) - WEEKDAY_ORDER.indexOf(b.weekday) || (a.time_slot?.start_time ?? "").localeCompare(b.time_slot?.start_time ?? ""));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><DoorOpen className="h-4 w-4" style={{ color: PRIMARY }} />{room.building} · {room.number}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10.5px] font-semibold px-2.5 py-1 rounded-lg" style={{ background: "hsl(var(--muted)/0.8)", color: "hsl(var(--muted-foreground))" }}>{room.capacity} ҷой</span>
            {room.floor != null && <span className="text-[10.5px] font-semibold px-2.5 py-1 rounded-lg" style={{ background: "hsl(var(--muted)/0.8)", color: "hsl(var(--muted-foreground))" }}>{room.floor}-қабат</span>}
            <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-lg" style={{ background: cond.tone + "18", color: cond.tone }}>{cond.label}</span>
            {room.has_projector && <span className="text-[10.5px] font-semibold px-2.5 py-1 rounded-lg flex items-center gap-1" style={{ background: PRIMARY + "14", color: PRIMARY }}><Projector className="h-3 w-3" />Проектор</span>}
            {room.has_smart_board && <span className="text-[10.5px] font-semibold px-2.5 py-1 rounded-lg flex items-center gap-1" style={{ background: PRIMARY + "14", color: PRIMARY }}><MonitorSmartphone className="h-3 w-3" />Smart Board</span>}
          </div>

          <div>
            <p className="text-[12px] font-bold mb-2" style={{ color: "hsl(var(--foreground))" }}>Ҷадвали ҳафтаина ({sorted.length} дарс)</p>
            {sorted.length === 0 ? (
              <p className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Дар семестри ҷорӣ дарс ҷадвалшуда нест</p>
            ) : (
              <div className="space-y-1 max-h-56 overflow-y-auto">
                {sorted.map(l => (
                  <div key={l.id} className="flex items-center gap-2 px-3 py-2 rounded-lg text-[11.5px]" style={{ background: "hsl(var(--background))" }}>
                    <span className="font-bold w-20 flex-shrink-0" style={{ color: PRIMARY }}>{WEEKDAY_LABEL[l.weekday] ?? l.weekday}</span>
                    <span className="flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>{l.time_slot ? `${l.time_slot.start_time.slice(0, 5)}-${l.time_slot.end_time.slice(0, 5)}` : "—"}</span>
                    <span className="flex-1 truncate" style={{ color: "hsl(var(--foreground))" }}>{l.subject?.name_tg ?? "—"}</span>
                    <span className="flex-shrink-0 font-mono text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{l.group?.name ?? "—"}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center gap-2 mb-2">
              <Calendar className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              <p className="text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Истифодабарии назарраси наздик (14 рӯз)</p>
            </div>
            {exams.length === 0 ? (
              <p className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Дар 14 рӯзи оянда имтиҳони ҷадвалшуда нест</p>
            ) : (
              <div className="space-y-1">
                {exams.map(e => (
                  <div key={e.id} className="flex items-center gap-2 px-3 py-2 rounded-lg text-[11.5px]" style={{ background: WARN + "0d" }}>
                    <span style={{ color: WARN }}>{new Date(e.exam_date).toLocaleString("tg-TJ")}</span>
                    <span className="flex-1 truncate" style={{ color: "hsl(var(--foreground))" }}>{e.subject?.name_tg ?? "—"} · {e.group?.name ?? "—"}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
