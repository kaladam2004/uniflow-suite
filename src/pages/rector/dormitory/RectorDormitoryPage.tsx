import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Home, BedDouble, Search, Phone, Calendar, Wallet, MessageSquareWarning, ChevronRight } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useRectorDormitoryData, type DormApplicationRow } from "./useRectorDormitoryData";
import ApplicationDetailDialog from "./ApplicationDetailDialog";

const PRIMARY = "hsl(243 75% 59%)";
const GOOD = "hsl(160 84% 30%)", WARN = "hsl(38 92% 40%)", BAD = "hsl(0 84% 48%)";

const BED_DOT: Record<string, string> = { free: "hsl(160 70% 45%)", occupied: "hsl(0 78% 58%)", reserved: "hsl(38 92% 55%)", maintenance: "hsl(220 9% 60%)" };
const STATUS_LABEL: Record<string, { label: string; tone: string }> = {
  submitted: { label: "Пешниҳодшуда", tone: PRIMARY }, under_review: { label: "Дар баррасӣ", tone: WARN },
  approved: { label: "Тасдиқшуда", tone: GOOD }, rejected: { label: "Радшуда", tone: BAD },
  waitlisted: { label: "Дар навбат", tone: "hsl(263 70% 55%)" }, allocated: { label: "Тақсимшуда", tone: GOOD },
};

function StatTile({ icon: Icon, label, value, hint, onClick }: { icon: React.ElementType; label: string; value: React.ReactNode; hint?: string; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={`rounded-xl p-3.5 ${onClick ? "cursor-pointer hover:-translate-y-0.5 transition-transform" : ""}`} style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      <div className="flex items-center gap-2 mb-1.5"><Icon className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} /><p className="text-[10px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</p></div>
      <p className="text-[19px] font-black leading-none" style={{ color: "hsl(var(--foreground))" }}>{value}</p>
      {hint && <p className="text-[9.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{hint}</p>}
    </div>
  );
}

export default function RectorDormitoryPage() {
  const navigate = useNavigate();
  const d = useRectorDormitoryData();
  const [dormFilter, setDormFilter] = useState("all");
  const [appSearch, setAppSearch] = useState("");
  const [appStatus, setAppStatus] = useState("all");
  const [selectedApp, setSelectedApp] = useState<DormApplicationRow | null>(null);
  const [appDialogOpen, setAppDialogOpen] = useState(false);

  const filteredRooms = useMemo(() => dormFilter === "all" ? d.rooms : d.rooms.filter(r => r.dormitory_id === dormFilter), [d.rooms, dormFilter]);

  const stats = useMemo(() => {
    const totalBeds = d.rooms.reduce((s, r) => s + r.dorm_beds.length, 0);
    const occupied = d.rooms.reduce((s, r) => s + r.dorm_beds.filter(b => b.status === "occupied").length, 0);
    const free = d.rooms.reduce((s, r) => s + r.dorm_beds.filter(b => b.status === "free").length, 0);
    return { totalBeds, occupied, free, rate: totalBeds > 0 ? Math.round((occupied / totalBeds) * 100) : 0 };
  }, [d.rooms]);

  const filteredApplications = useMemo(() => {
    const q = appSearch.toLowerCase();
    return d.applications
      .filter(a => appStatus === "all" || a.status === appStatus)
      .filter(a => !q || `${a.student?.profile?.last_name ?? ""} ${a.student?.profile?.first_name ?? ""} ${a.student?.student_id_number ?? ""}`.toLowerCase().includes(q));
  }, [d.applications, appSearch, appStatus]);

  const paidCount = d.allocations.filter(a => d.paidThisMonth.has(a.id)).length;

  const openApplication = (a: DormApplicationRow) => { setSelectedApp(a); setAppDialogOpen(true); };

  return (
    <div className="p-6 max-w-[1200px] mx-auto space-y-5 animate-in fade-in duration-500 pb-16">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest mb-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Ректор · Назорат</p>
        <h1 className="text-[22px] font-bold tracking-tight flex items-center gap-2.5" style={{ color: "hsl(var(--foreground))" }}>
          <Home className="h-5 w-5" style={{ color: PRIMARY }} />Маркази хобгоҳ
        </h1>
        <p className="text-[12.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>Назорати ҷойгиршавӣ, дархостҳо ва пардохт — идоракунии амалиётӣ дар ихтиёри мудири хобгоҳ мемонад</p>
      </div>

      {d.isLoading ? <div className="grid grid-cols-2 md:grid-cols-5 gap-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}</div> : (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <StatTile icon={BedDouble} label="Ҷойҳо" value={stats.totalBeds} hint={`${d.dormitories.length} бино`} />
          <StatTile icon={BedDouble} label="Ишғолшуда" value={`${stats.rate}%`} hint={`${stats.occupied} аз ${stats.totalBeds}`} />
          <StatTile icon={Calendar} label="Дар навбат" value={d.waitingList.length} hint="Аризаи интизорӣ" />
          <StatTile icon={Wallet} label="Пардохти моҳи ҷорӣ" value={`${paidCount}/${d.allocations.length}`} hint="Аз рӯи ҷойгиршавии фаъол" />
          <StatTile icon={MessageSquareWarning} label="Шикоятҳои марбут" value={d.dormComplaintsCount} hint="Донишгоҳӣ" onClick={() => navigate("/rector/complaints?category=dormitory")} />
        </div>
      )}

      <Tabs defaultValue="occupancy">
        <TabsList className="h-auto p-1.5 gap-1 rounded-xl w-full justify-start flex-wrap" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <TabsTrigger value="occupancy" className="px-4 py-2 rounded-lg text-[12.5px] font-semibold data-[state=active]:shadow-sm">Ҷойгиршавӣ</TabsTrigger>
          <TabsTrigger value="applications" className="px-4 py-2 rounded-lg text-[12.5px] font-semibold data-[state=active]:shadow-sm">Дархостҳо<span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: PRIMARY + "18", color: PRIMARY }}>{d.applications.length}</span></TabsTrigger>
          <TabsTrigger value="waiting" className="px-4 py-2 rounded-lg text-[12.5px] font-semibold data-[state=active]:shadow-sm">Навбат<span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: PRIMARY + "18", color: PRIMARY }}>{d.waitingList.length}</span></TabsTrigger>
          <TabsTrigger value="payments" className="px-4 py-2 rounded-lg text-[12.5px] font-semibold data-[state=active]:shadow-sm">Пардохт</TabsTrigger>
        </TabsList>

        <TabsContent value="occupancy" className="mt-5 space-y-4">
          {d.perDormitorySummary.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {d.perDormitorySummary.map(s => (
                <div key={s.id} className="flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] font-bold truncate" style={{ color: "hsl(var(--foreground))" }}>{s.name}</p>
                    <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.occupied} аз {s.total} ҷой</p>
                  </div>
                  <span className="text-[13px] font-black tabular-nums flex-shrink-0" style={{ color: s.rate > 90 ? BAD : PRIMARY }}>{s.rate}%</span>
                </div>
              ))}
            </div>
          )}
          <Select value={dormFilter} onValueChange={setDormFilter}>
            <SelectTrigger className="h-9 rounded-lg text-[12px] w-[220px]"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">Ҳамаи хобгоҳҳо</SelectItem>{d.dormitories.map(dm => <SelectItem key={dm.id} value={dm.id}>{dm.name}</SelectItem>)}</SelectContent>
          </Select>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredRooms.map(r => {
              const total = r.dorm_beds.length;
              const occ = r.dorm_beds.filter(b => b.status === "occupied").length;
              return (
                <div key={r.id} className="rounded-xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{r.dormitories?.name ?? "—"} · {r.room_number}</p>
                      <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{r.floor != null ? `${r.floor}-қават · ` : ""}{r.capacity}-нафара</p>
                    </div>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted)/0.8)", color: "hsl(var(--muted-foreground))" }}>{occ}/{total}</span>
                  </div>
                  <div className="flex gap-1.5 flex-wrap">
                    {r.dorm_beds.map(b => <span key={b.id} title={b.status} className="h-4 w-4 rounded-md" style={{ background: BED_DOT[b.status] ?? BED_DOT.free }} />)}
                  </div>
                </div>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="applications" className="mt-5 space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
              <input value={appSearch} onChange={e => setAppSearch(e.target.value)} placeholder="Ҷустуҷӯи донишҷӯ..." className="w-full h-9 pl-8 pr-3 rounded-lg text-[12.5px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
            </div>
            <Select value={appStatus} onValueChange={setAppStatus}>
              <SelectTrigger className="h-9 rounded-lg text-[12px] w-[180px]"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">Ҳама ҳолатҳо</SelectItem>{Object.entries(STATUS_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="rounded-xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
            <div className="max-h-[520px] overflow-y-auto">
              {filteredApplications.length === 0 ? <p className="text-center py-10 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Дархост ёфт нашуд</p> : filteredApplications.map((a, i) => {
                const s = STATUS_LABEL[a.status] ?? { label: a.status, tone: "hsl(var(--muted-foreground))" };
                const name = `${a.student?.profile?.last_name ?? ""} ${a.student?.profile?.first_name ?? ""}`.trim() || "—";
                return (
                  <button key={a.id} onClick={() => openApplication(a)} className="w-full text-left px-4 py-3 hover:bg-[hsl(var(--accent)/0.4)] transition-colors" style={{ borderTop: i > 0 ? "1px solid hsl(var(--border)/0.5)" : "none" }}>
                    <div className="flex items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{name}</p>
                        <p className="text-[10.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{a.student?.student_id_number ?? "—"} · {a.student?.group?.name ?? "—"}</p>
                      </div>
                      {a.phone && <span className="text-[10.5px] flex items-center gap-1 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}><Phone className="h-3 w-3" />{a.phone}</span>}
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md flex-shrink-0" style={{ background: s.tone + "18", color: s.tone }}>{s.label}</span>
                      <ChevronRight className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="waiting" className="mt-5 space-y-2">
          {d.waitingList.length === 0 ? <p className="text-center py-10 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Навбат холист</p> : d.waitingList.map((a, i) => {
            const name = `${a.student?.profile?.last_name ?? ""} ${a.student?.profile?.first_name ?? ""}`.trim() || "—";
            return (
              <button key={a.id} onClick={() => openApplication(a)} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left hover:bg-[hsl(var(--accent)/0.4)] transition-colors" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <span className="h-7 w-7 rounded-lg flex items-center justify-center text-[11px] font-black flex-shrink-0" style={{ background: PRIMARY + "18", color: PRIMARY }}>{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{name}</p>
                  <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{a.student?.group?.name ?? "—"} · {new Date(a.created_at).toLocaleDateString("tg-TJ")}</p>
                </div>
              </button>
            );
          })}
        </TabsContent>

        <TabsContent value="payments" className="mt-5 space-y-2">
          <p className="text-[11.5px] px-1 mb-2" style={{ color: "hsl(var(--muted-foreground))" }}>Вазъи пардохти хобгоҳ барои моҳи ҷорӣ, аз рӯи ҷойгиршавии фаъол</p>
          {d.allocations.length === 0 ? <p className="text-center py-10 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ҷойгиршавии фаъол нест</p> : d.allocations.map((al, i) => {
            const name = `${al.student?.profile?.last_name ?? ""} ${al.student?.profile?.first_name ?? ""}`.trim() || "—";
            const paid = d.paidThisMonth.has(al.id);
            return (
              <div key={al.id} className="flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{name}</p>
                  <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{al.bed?.room?.dormitory?.name ?? "—"} · {al.bed?.room?.room_number ?? "—"}-{al.bed?.bed_number ?? "—"}</p>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md flex-shrink-0" style={{ background: paid ? GOOD + "18" : WARN + "18", color: paid ? GOOD : WARN }}>{paid ? "Пардохта" : "Пардохта нашуд"}</span>
              </div>
            );
          })}
        </TabsContent>
      </Tabs>

      <ApplicationDetailDialog open={appDialogOpen} onOpenChange={setAppDialogOpen} application={selectedApp} reviewerName={selectedApp ? d.reviewerName(selectedApp.reviewed_by) : null} />
    </div>
  );
}
