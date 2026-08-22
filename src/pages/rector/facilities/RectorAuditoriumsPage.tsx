import { useMemo, useState } from "react";
import { DoorOpen, Building2, Info, ChevronDown, ChevronRight, Wrench, Projector, MonitorSmartphone } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useRectorAuditoriumsData, type ClassroomRow } from "./useRectorAuditoriumsData";
import ClassroomDetailDialog from "./ClassroomDetailDialog";

const PRIMARY = "hsl(243 75% 59%)";
const GOOD = "hsl(160 84% 30%)", WARN = "hsl(38 92% 40%)", BAD = "hsl(0 84% 48%)";

const TYPE_LABEL: Record<string, string> = {
  lecture: "Лексионӣ", seminar: "Семинарӣ", laboratory: "Озмоишгоҳ", computer: "Компютерӣ", sport: "Варзишӣ", other: "Дигар",
};
const CONDITION_LABEL: Record<string, { label: string; tone: string }> = {
  good: { label: "Хуб", tone: GOOD }, needs_repair: { label: "Таъмирталаб", tone: WARN },
  under_repair: { label: "Дар таъмир", tone: WARN }, out_of_service: { label: "Ғайрифаъол", tone: BAD },
};

function utilizationTone(pct: number) {
  if (pct >= 80) return BAD;
  if (pct >= 50) return WARN;
  return GOOD;
}

export default function RectorAuditoriumsPage() {
  const d = useRectorAuditoriumsData();
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [selectedRoom, setSelectedRoom] = useState<ClassroomRow | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const toggleBuilding = (b: string) => setCollapsed(s => {
    const n = new Set(s);
    if (n.has(b)) n.delete(b); else n.add(b);
    return n;
  });

  const avgUtilization = useMemo(() => {
    if (d.classrooms.length === 0) return 0;
    const total = d.classrooms.reduce((s, c) => s + Math.min(100, Math.round(((d.occupancy.get(c.id) ?? 0) / d.maxSlotsPerWeek) * 100)), 0);
    return Math.round(total / d.classrooms.length);
  }, [d.classrooms, d.occupancy, d.maxSlotsPerWeek]);

  const openRoom = (r: ClassroomRow) => { setSelectedRoom(r); setDetailOpen(true); };

  return (
    <div className="p-6 max-w-[1200px] mx-auto space-y-5 animate-in fade-in duration-500 pb-16">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest mb-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Ректор · Академӣ</p>
        <h1 className="text-[22px] font-bold tracking-tight flex items-center gap-2.5" style={{ color: "hsl(var(--foreground))" }}>
          <DoorOpen className="h-5 w-5" style={{ color: PRIMARY }} />Фазои донишгоҳ
        </h1>
        <p className="text-[12.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>Феҳристи бино → ошёна → аудитория, таҷҳизот, ҳолат ва истифодабарӣ</p>
      </div>

      <div className="flex items-start gap-2.5 p-3.5 rounded-xl" style={{ background: PRIMARY + "0d", border: `1px solid ${PRIMARY}33` }}>
        <Info className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" style={{ color: PRIMARY }} />
        <p className="text-[11px]" style={{ color: "hsl(var(--foreground))" }}>
          Ин феҳрист ҷои харитаи визуалиро мегирад (дар SMART UMS модели координатаи бино вуҷуд надорад). Фоизи истифодабарӣ тахминист (нисбат ба {d.maxSlotsPerWeek} ҷои имконпазир).
        </p>
      </div>

      {d.isLoading ? <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}</div> : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="rounded-xl p-3.5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <p className="text-[10px] font-semibold mb-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳамагӣ аудитория</p>
            <p className="text-[19px] font-black" style={{ color: "hsl(var(--foreground))" }}>{d.classrooms.length}</p>
          </div>
          <div className="rounded-xl p-3.5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <p className="text-[10px] font-semibold mb-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>Бинои таълимӣ</p>
            <p className="text-[19px] font-black" style={{ color: "hsl(var(--foreground))" }}>{d.byBuildingFloor.length}</p>
          </div>
          <div className="rounded-xl p-3.5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <p className="text-[10px] font-semibold mb-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>Истифодабарии миёна</p>
            <p className="text-[19px] font-black" style={{ color: "hsl(var(--foreground))" }}>{avgUtilization}%</p>
          </div>
          <div className="rounded-xl p-3.5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <p className="text-[10px] font-semibold mb-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>Дар таъмир</p>
            <p className="text-[19px] font-black" style={{ color: d.underRepairCount > 0 ? WARN : GOOD }}>{d.underRepairCount}</p>
          </div>
        </div>
      )}

      {d.isLoading ? (
        <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
      ) : d.byBuildingFloor.length === 0 ? (
        <div className="py-14 flex flex-col items-center gap-3">
          <Building2 className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Аудитория ёфт нашуд</p>
        </div>
      ) : (
        <div className="space-y-3">
          {d.byBuildingFloor.map(({ building, floors }) => {
            const isCollapsed = collapsed.has(building);
            const roomCount = floors.reduce((s, f) => s + f.rooms.length, 0);
            return (
              <div key={building} className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <button onClick={() => toggleBuilding(building)} className="w-full flex items-center gap-2.5 px-5 py-3.5 text-left" style={{ borderBottom: isCollapsed ? "none" : "1px solid hsl(var(--border))" }}>
                  {isCollapsed ? <ChevronRight className="h-4 w-4 flex-shrink-0" /> : <ChevronDown className="h-4 w-4 flex-shrink-0" />}
                  <Building2 className="h-4 w-4 flex-shrink-0" style={{ color: PRIMARY }} />
                  <span className="text-[13.5px] font-bold flex-1" style={{ color: "hsl(var(--foreground))" }}>Бинои {building}</span>
                  <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-md" style={{ background: "hsl(var(--muted)/0.8)", color: "hsl(var(--muted-foreground))" }}>{roomCount} аудитория</span>
                </button>
                {!isCollapsed && (
                  <div className="p-4 space-y-4">
                    {floors.map(({ floor, rooms }) => (
                      <div key={floor}>
                        <p className="text-[11px] font-bold uppercase tracking-wide mb-2" style={{ color: "hsl(var(--muted-foreground))" }}>{floor}</p>
                        <div className="space-y-1.5">
                          {rooms.map(r => {
                            const occ = d.occupancy.get(r.id) ?? 0;
                            const pct = Math.min(100, Math.round((occ / d.maxSlotsPerWeek) * 100));
                            const cond = CONDITION_LABEL[r.condition] ?? { label: r.condition, tone: "hsl(var(--muted-foreground))" };
                            return (
                              <button key={r.id} onClick={() => openRoom(r)} className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left hover:bg-[hsl(var(--accent)/0.4)] transition-colors" style={{ background: "hsl(var(--background))" }}>
                                <span className="text-[12.5px] font-bold w-14 flex-shrink-0" style={{ color: "hsl(var(--foreground))" }}>{r.number}</span>
                                <span className="text-[10.5px] flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>{TYPE_LABEL[r.type] ?? r.type} · {r.capacity} ҷой</span>
                                <div className="flex items-center gap-1 flex-shrink-0">
                                  {r.has_projector && <Projector className="h-3 w-3" style={{ color: PRIMARY }} />}
                                  {r.has_smart_board && <MonitorSmartphone className="h-3 w-3" style={{ color: PRIMARY }} />}
                                  {r.condition !== "good" && <Wrench className="h-3 w-3" style={{ color: WARN }} />}
                                </div>
                                <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-md flex-shrink-0 ml-auto" style={{ background: cond.tone + "18", color: cond.tone }}>{cond.label}</span>
                                <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-md flex-shrink-0 w-12 text-center" style={{ background: utilizationTone(pct) + "18", color: utilizationTone(pct) }}>{pct}%</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ClassroomDetailDialog open={detailOpen} onOpenChange={setDetailOpen} room={selectedRoom} lessons={selectedRoom ? d.lessonsForRoom(selectedRoom.id) : []} exams={selectedRoom ? d.examsForRoom(selectedRoom.id) : []} />
    </div>
  );
}
