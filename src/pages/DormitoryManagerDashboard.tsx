import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import {
  Building2, Users, DollarSign, BedDouble,
  ClipboardList, Activity, ShieldCheck,
  FolderOpen, ScrollText, CheckCircle2, XCircle, Search, LogIn, LogOut, Phone, ChevronRight
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { calcOccupancyRate } from "@/lib/dormitory";
import { AIInsightCard, type QuickInsight } from "@/components/profile360/AIInsightCard";
import { Panel, PillTabs, Chip, EmptyBlock } from "@/components/profile360/primitives";
import { initials } from "@/lib/utils";

function ParentInfoRow({ studentId }: { studentId: string }) {
  const { data: parents, isLoading } = useQuery({
    queryKey: ["student-parents", studentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("parent_students")
        .select(`
          is_primary,
          parent:parent_profiles(
            relation, phone_alt,
            profile:profiles!parent_profiles_user_id_fkey(first_name, last_name, phone)
          )
        `)
        .eq("student_id", studentId);
      if (error) return [];
      return data as any[];
    },
    enabled: !!studentId,
  });

  if (isLoading) return <div className="text-[11px] text-muted-foreground animate-pulse mt-2">Боргузории маълумоти волидайн...</div>;
  if (!parents || parents.length === 0) return null;

  return (
    <div className="flex flex-col gap-1.5 mt-3 pt-3 border-t border-dashed">
      <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Волидайн / Сарпараст</p>
      {parents.map((p, i) => {
        const profile = p.parent?.profile;
        const name = profile ? `${profile.last_name || ""} ${profile.first_name || ""}`.trim() : "Номаълум";
        return (
          <div key={i} className="flex justify-between items-center bg-muted/30 p-2 rounded-lg border">
            <div>
              <span className="text-[12px] font-semibold text-foreground">
                {name} <span className="text-[10.5px] font-normal text-muted-foreground">({p.parent?.relation || "Сарпараст"})</span>
              </span>
            </div>
            <span className="text-[11px] font-mono text-muted-foreground">
              {profile?.phone || p.parent?.phone_alt || "Телефон нест"}
            </span>
          </div>
        );
      })}
    </div>
  );
}

const TABS = [
  { key: "applications", label: "Дархостҳо", icon: ClipboardList },
  { key: "residents", label: "Сокинон", icon: Users },
  { key: "rooms", label: "Ҳуҷраҳо", icon: Building2 },
];

export default function DormitoryManagerDashboard() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("applications");
  const [selectedApp, setSelectedApp] = useState<any>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["dormitory-command-center"],
    queryFn: async () => {
      const [
        dormsRes,
        roomsRes,
        bedsRes,
        appsRes,
        allocsRes
      ] = await Promise.all([
        supabase.from("dormitories").select("*").eq("is_active", true),
        supabase.from("dorm_rooms").select("*"),
        supabase.from("dorm_beds").select("*"),
        supabase.from("dorm_applications").select(`*, student:students!dorm_applications_student_id_fkey(id, user_id, student_id_number, group:groups(name))`).order("created_at", { ascending: false }),
        supabase.from("dorm_allocations").select(`*, bed:dorm_beds!dorm_allocations_bed_id_fkey(room_id, bed_number, room:dorm_rooms!dorm_beds_room_id_fkey(dormitory_id, room_number)), student:students!dorm_allocations_student_id_fkey(id, user_id)`).eq("is_active", true).order("created_at", { ascending: false })
      ]);

      if (allocsRes.error) console.error("Allocations Error:", allocsRes.error);
      if (appsRes.error) console.error("Applications Error:", appsRes.error);

      const dorms = dormsRes.data;
      const rooms = roomsRes.data;
      const beds = bedsRes.data;
      const apps = appsRes.data;
      const allocs = allocsRes.data;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const userIds = new Set([
        ...(apps || []).map((a: any) => a.student?.user_id),
        ...(allocs || []).map((a: any) => a.student?.user_id)
      ].filter(Boolean));

      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name, avatar_url")
        .in("user_id", Array.from(userIds));
        
      const profileMap = new Map(profiles?.map(p => [p.user_id, p]) || []);

      return {
        dorms: dorms || [],
        rooms: rooms || [],
        beds: beds || [],
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        apps: (apps || []).map(a => ({ ...a, profile: profileMap.get((a.student as any)?.user_id) })),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        allocs: (allocs || []).map(a => ({ ...a, profile: profileMap.get((a.student as any)?.user_id) })),
      };
    },
  });

  const totalBeds = data?.beds.length || 0;
  const occupiedBeds = data?.beds.filter(b => b.status === "occupied").length || 0;
  const freeBeds = data?.beds.filter(b => b.status === "free").length || 0;
  const maintenanceBeds = data?.beds.filter(b => b.status === "maintenance").length || 0;
  const occupancyRate = calcOccupancyRate(occupiedBeds, totalBeds);

  const pendingApps = data?.apps.filter(a => ["submitted", "under_review", "waitlisted"].includes(a.status)) || [];
  const activeResidentsCount = data?.allocs.length || 0;

  const vipRooms = data?.rooms.filter(r => r.capacity <= 2) || [];
  const normalRooms = data?.rooms.filter(r => r.capacity > 2) || [];

  const mainStats = [
    { label: "Биноҳо", value: data?.dorms.length || 0, icon: Building2, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: "Ҳуҷраҳо", value: data?.rooms.length || 0, icon: BedDouble, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: "Дархостҳои нав", value: pendingApps.length, icon: ClipboardList, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
    { label: "Сокинони фаъол", value: activeResidentsCount, icon: Users, color: "hsl(346 74% 48%)", bg: "hsl(346 74% 58% / 0.12)" },
  ];

  const quickInsights: QuickInsight[] = [];
  if (data) {
    quickInsights.push({ text: `Дараҷаи ишғол: ${occupancyRate}% (${occupiedBeds}/${totalBeds} ҷой)`, tone: occupancyRate >= 90 ? "critical" : occupancyRate >= 75 ? "warning" : "good" });
    if (maintenanceBeds > 0) quickInsights.push({ text: `${maintenanceBeds} ҷой дар ҳолати таъмир қарор дорад`, tone: "warning" });
    if (pendingApps.length > 0) quickInsights.push({ text: `${pendingApps.length} дархост интизори баррасӣ мебошад`, tone: pendingApps.length > 10 ? "critical" : "warning" });
  }

  const aiPrompt = data
    ? `Ту ёрдамчии идоракунии хобгоҳ ҳастӣ. Дар асоси ин рақамҳо дар 2 ҷумлаи кӯтоҳи тоҷикӣ маслиҳати амалӣ пешниҳод кун: ${totalBeds} ҷои умумӣ, дараҷаи ишғол ${occupancyRate}%, ${freeBeds} ҷои холӣ, ${maintenanceBeds} ҷой дар таъмир, ${pendingApps.length} дархости баррасинашуда. Танҳо матн, бе рӯйхат.`
    : null;

  return (
    <div className="space-y-6 w-full pb-10">
      {/* ── Aurora Hero Command Center ── */}
      <div className="relative overflow-hidden rounded-[32px] p-8 text-white"
        style={{ background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 40%, #1e0a3c 70%, #0f172a 100%)" }}>
        <div className="absolute top-0 left-1/4 w-[500px] h-[500px] rounded-full opacity-20 blur-3xl pointer-events-none"
          style={{ background: "radial-gradient(circle, #6366f1, transparent)" }} />
        <div className="absolute bottom-0 right-1/4 w-[400px] h-[400px] rounded-full opacity-15 blur-3xl pointer-events-none"
          style={{ background: "radial-gradient(circle, #8b5cf6, transparent)" }} />
        <div className="relative z-10 flex flex-col xl:flex-row justify-between items-start xl:items-end gap-8">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 backdrop-blur-md">
              <Activity className="h-4 w-4 text-emerald-400 animate-pulse" />
              <span className="text-[12px] font-black text-indigo-300 uppercase tracking-[0.2em]">Маркази идоракунӣ</span>
            </div>
            <div>
              <h1 className="text-3xl xl:text-5xl font-black tracking-tight leading-none mb-3">Хобгоҳ</h1>
              <p className="text-indigo-200/70 text-[15px] max-w-xl">
                Назорат ва идоракунии пурраи биноҳо, ҳуҷраҳо, сокинон ва дархостҳо дар вақти воқеӣ.
              </p>
            </div>
            <div className="flex flex-wrap gap-4 pt-2">
              {mainStats.map((s, i) => (
                <div key={s.label} className="flex items-center gap-3.5 px-5 py-3 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm">
                  <div className="w-2 h-2 rounded-full shadow-[0_0_10px_currentColor]" style={{ backgroundColor: ["#818cf8", "#34d399", "#a78bfa", "#f87171"][i] }} />
                  <div>
                    <div className="text-[10px] font-black uppercase tracking-widest text-white/50 mb-0.5">{s.label}</div>
                    <span className="text-xl font-black leading-none" style={{ color: ["#818cf8", "#34d399", "#a78bfa", "#f87171"][i] }}>{isLoading ? "—" : s.value}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-3 w-full xl:w-auto">
            <button onClick={() => navigate("/dormitory-manager/applications")}
              className="h-14 px-8 rounded-2xl font-black gap-2.5 flex items-center justify-center text-[15px] flex-shrink-0 shadow-lg shadow-indigo-500/25 transition-transform hover:scale-[1.02] active:scale-[0.98]"
              style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
              <ClipboardList className="h-5 w-5" />Баррасии дархостҳои нав
            </button>
            <button onClick={() => navigate("/dormitory-manager/residents")}
              className="h-14 px-8 rounded-2xl font-bold gap-2.5 flex items-center justify-center text-[15px] flex-shrink-0 bg-white/10 hover:bg-white/15 backdrop-blur-md transition-colors border border-white/10">
              <Users className="h-5 w-5 opacity-70" />Ҷойгиркунии донишҷӯён
            </button>
          </div>
        </div>
      </div>

      {/* ── Secondary Metrics ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <div className="p-4 rounded-2xl flex flex-col justify-between" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <p className="text-[11px] font-bold uppercase tracking-wider mb-2" style={{ color: "hsl(var(--muted-foreground))" }}>Ҷойҳои холӣ</p>
          <p className="text-[24px] font-black leading-none" style={{ color: "hsl(160 68% 39%)" }}>{isLoading ? "—" : freeBeds}</p>
        </div>
        <div className="p-4 rounded-2xl flex flex-col justify-between" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <p className="text-[11px] font-bold uppercase tracking-wider mb-2" style={{ color: "hsl(var(--muted-foreground))" }}>Дар таъмир</p>
          <p className="text-[24px] font-black leading-none" style={{ color: "hsl(38 92% 50%)" }}>{isLoading ? "—" : maintenanceBeds}</p>
        </div>
        <div className="p-4 rounded-2xl flex flex-col justify-between" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <p className="text-[11px] font-bold uppercase tracking-wider mb-2" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳуҷраҳои VIP</p>
          <p className="text-[24px] font-black leading-none" style={{ color: "hsl(258 76% 50%)" }}>{isLoading ? "—" : vipRooms.length}</p>
        </div>
        <div className="p-4 rounded-2xl flex flex-col justify-between" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <p className="text-[11px] font-bold uppercase tracking-wider mb-2" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳуҷраҳои оддӣ</p>
          <p className="text-[24px] font-black leading-none" style={{ color: "hsl(217 80% 48%)" }}>{isLoading ? "—" : normalRooms.length}</p>
        </div>
        <div className="p-4 rounded-2xl flex flex-col justify-between col-span-2" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center justify-between mb-2">
            <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>Ишғол (Гендер)</p>
            <ShieldCheck className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
          </div>
          <div className="flex items-end gap-4">
            <div>
              <span className="text-[24px] font-black leading-none mr-1.5" style={{ color: "hsl(217 80% 48%)" }}>
                {isLoading ? "—" : data?.rooms.filter(r => r.gender === "male").reduce((acc, r) => acc + r.capacity, 0) || 0}
              </span>
              <span className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Писарон</span>
            </div>
            <div>
              <span className="text-[24px] font-black leading-none mr-1.5" style={{ color: "hsl(346 74% 48%)" }}>
                {isLoading ? "—" : data?.rooms.filter(r => r.gender === "female").reduce((acc, r) => acc + r.capacity, 0) || 0}
              </span>
              <span className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Дӯхтарон</span>
            </div>
          </div>
        </div>
      </div>

      {quickInsights.length > 0 && (
        <AIInsightCard prompt={aiPrompt} insights={quickInsights} gradientFrom="hsl(258 76% 40%)" gradientTo="hsl(280 76% 40%)" />
      )}

      {/* ── Building Capacity Breakdown ── */}
      <Panel title="Таҳлили биноҳо ва ишғолият" icon={Building2} accent="violet">
        {isLoading ? (
          <div className="flex gap-4">{[1, 2].map(i => <div key={i} className="h-24 w-full rounded-2xl bg-muted animate-pulse" />)}</div>
        ) : data?.dorms.length === 0 ? (
          <EmptyBlock text="Биноҳо ёфт нашуданд" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {data?.dorms.map(dorm => {
              const dormRooms = data.rooms.filter(r => r.dormitory_id === dorm.id);
              const dormBeds = data.beds.filter(b => dormRooms.some(r => r.id === b.room_id));
              const bOccupied = dormBeds.filter(b => b.status === "occupied").length;
              const bFree = dormBeds.filter(b => b.status === "free").length;
              const bPct = calcOccupancyRate(bOccupied, dormBeds.length);
              
              return (
                <div key={dorm.id} className="p-4 rounded-2xl" style={{ background: "hsl(var(--muted)/0.4)", border: "1px solid hsl(var(--border))" }}>
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h4 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{dorm.name || dorm.code || `Бинои ${dorm.id.slice(0,4)}`}</h4>
                      <p className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{dorm.floors} ошёна · {dormRooms.length} ҳуҷра</p>
                    </div>
                    <Chip accent={bPct >= 90 ? "rose" : bPct >= 75 ? "amber" : "emerald"}>{bPct}% Ишғол</Chip>
                  </div>
                  <div className="h-2.5 rounded-full overflow-hidden mb-3" style={{ background: "hsl(var(--muted))" }}>
                    <div className="h-full rounded-full transition-all" style={{ width: `${bPct}%`, background: bPct >= 90 ? "hsl(0 84% 60%)" : bPct >= 75 ? "hsl(38 92% 50%)" : "hsl(160 84% 39%)" }} />
                  </div>
                  <div className="flex justify-between text-[11px] font-semibold">
                    <span style={{ color: "hsl(var(--muted-foreground))" }}>Ҷойҳои холӣ: <b style={{ color: "hsl(var(--foreground))" }}>{bFree}</b></span>
                    <span style={{ color: "hsl(var(--muted-foreground))" }}>Ҳамагӣ: {dormBeds.length}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      {/* ── Operational Area ── */}
      <div className="mt-8">
        <PillTabs items={TABS} active={activeTab} onChange={setActiveTab} />
        
        {activeTab === "applications" && (
          <Panel title="Дархостҳои охирин" icon={ClipboardList} accent="blue" 
            actions={<Button variant="outline" size="sm" className="h-8 text-xs rounded-xl" onClick={() => navigate("/dormitory-manager/applications")}>Ҳамаи дархостҳо</Button>}>
            {isLoading ? <div className="h-32 bg-muted rounded-2xl animate-pulse" /> : pendingApps.length === 0 ? <EmptyBlock text="Дархости нав нест" /> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-xs text-muted-foreground">
                      <th className="text-left py-3 font-semibold uppercase tracking-wider">Донишҷӯ</th>
                      <th className="text-left py-3 font-semibold uppercase tracking-wider">Сана</th>
                      <th className="text-left py-3 font-semibold uppercase tracking-wider">Ҳолат</th>
                      <th className="text-right py-3 font-semibold uppercase tracking-wider">Амал</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingApps.slice(0, 5).map((app: any) => (
                      <tr key={app.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors cursor-pointer" onClick={() => setSelectedApp(app)}>
                        <td className="py-3">
                          <div className="flex items-center gap-3">
                            <div className="h-8 w-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs font-bold shrink-0">
                              {app.profile?.avatar_url ? <img src={app.profile.avatar_url} className="h-full w-full rounded-full object-cover" /> : initials(app.profile?.last_name, app.profile?.first_name)}
                            </div>
                            <div>
                              <p className="font-semibold text-[13px]">{app.profile?.last_name} {app.profile?.first_name}</p>
                              <p className="text-[11px] text-muted-foreground">ID: {app.student_id?.slice(0, 8)}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 text-[13px]">{new Date(app.created_at).toLocaleDateString("tg-TJ")}</td>
                        <td className="py-3">
                          <Chip accent={app.status === "submitted" ? "blue" : app.status === "waitlisted" ? "amber" : "slate"}>
                            {app.status}
                          </Chip>
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground">
                            <ChevronRight className="h-4 w-4" />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        )}

        {activeTab === "residents" && (
          <Panel title="Сокинони фаъол" icon={Users} accent="rose"
            actions={<Button variant="outline" size="sm" className="h-8 text-xs rounded-xl" onClick={() => navigate("/dormitory-manager/residents")}>Ҳамаи сокинон</Button>}>
            {isLoading ? <div className="h-32 bg-muted rounded-2xl animate-pulse" /> : data?.allocs.length === 0 ? <EmptyBlock text="Сокини фаъол нест" /> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-xs text-muted-foreground">
                      <th className="text-left py-3 font-semibold uppercase tracking-wider">Донишҷӯ</th>
                      <th className="text-left py-3 font-semibold uppercase tracking-wider">Бино / Ҳуҷра</th>
                      <th className="text-left py-3 font-semibold uppercase tracking-wider">Вуруд</th>
                      <th className="text-right py-3 font-semibold uppercase tracking-wider">Амал</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data?.allocs.slice(0, 5).map((alloc: any) => (
                      <tr key={alloc.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors cursor-pointer" onClick={() => navigate(`/dormitory-manager/residents/${alloc.id}`)}>
                        <td className="py-3">
                          <div className="flex items-center gap-3">
                            <div className="h-8 w-8 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center text-xs font-bold shrink-0">
                              {alloc.profile?.avatar_url ? <img src={alloc.profile.avatar_url} className="h-full w-full rounded-full object-cover" /> : initials(alloc.profile?.last_name, alloc.profile?.first_name)}
                            </div>
                            <div>
                              <p className="font-semibold text-[13px]">{alloc.profile?.last_name} {alloc.profile?.first_name}</p>
                              <p className="text-[11px] text-muted-foreground">ID: {alloc.student_id?.slice(0, 8)}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3">
                          <div className="flex items-center gap-1.5">
                            <Badge variant="outline" className="text-[11px]">{alloc.bed?.room?.dormitory_id?.slice(0, 4)}</Badge>
                            <span className="text-[13px] font-semibold">Ҳуҷраи {alloc.bed?.room?.room_number}</span>
                          </div>
                        </td>
                        <td className="py-3 text-[13px]">{alloc.checked_in_at ? new Date(alloc.checked_in_at).toLocaleDateString("tg-TJ") : "—"}</td>
                        <td className="py-3 text-right">
                          <div className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground">
                            <ChevronRight className="h-4 w-4" />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        )}

        {activeTab === "rooms" && (
          <Panel title="Ҳуҷраҳои дастрас ва таъмирӣ" icon={Building2} accent="emerald"
            actions={<Button variant="outline" size="sm" className="h-8 text-xs rounded-xl" onClick={() => navigate("/dormitory-manager/rooms")}>Идоракунӣ</Button>}>
            {isLoading ? <div className="h-32 bg-muted rounded-2xl animate-pulse" /> : data?.rooms.length === 0 ? <EmptyBlock text="Ҳуҷра ёфт нашуд" /> : (() => {
              // Get rooms that have free beds or maintenance beds
              const roomsWithStats = data.rooms.map(room => {
                const roomBeds = data.beds.filter(b => b.room_id === room.id);
                return {
                  ...room,
                  freeCount: roomBeds.filter(b => b.status === "free").length,
                  maintenanceCount: roomBeds.filter(b => b.status === "maintenance").length,
                  dorm: data.dorms.find(d => d.id === room.dormitory_id)
                };
              }).filter(r => r.freeCount > 0 || r.maintenanceCount > 0)
                .sort((a, b) => b.freeCount - a.freeCount || b.maintenanceCount - a.maintenanceCount);

              if (roomsWithStats.length === 0) return <EmptyBlock text="Ҳамаи ҳуҷраҳо пур мебошанд" />;

              return (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-xs text-muted-foreground">
                        <th className="text-left py-3 font-semibold uppercase tracking-wider">Бино / Ҳуҷра</th>
                        <th className="text-center py-3 font-semibold uppercase tracking-wider">Ғунҷоиш</th>
                        <th className="text-center py-3 font-semibold uppercase tracking-wider">Холӣ</th>
                        <th className="text-center py-3 font-semibold uppercase tracking-wider">Таъмир</th>
                        <th className="text-right py-3 font-semibold uppercase tracking-wider">Амал</th>
                      </tr>
                    </thead>
                    <tbody>
                      {roomsWithStats.slice(0, 5).map((room: any) => (
                        <tr key={room.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors cursor-pointer" onClick={() => navigate(`/dormitory-manager/rooms`)}>
                          <td className="py-3">
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="text-[11px] font-bold">{room.dorm?.name || room.dorm?.code || `Б-${room.dormitory_id.slice(0,4)}`}</Badge>
                              <span className="text-[13px] font-semibold">Ҳуҷраи {room.room_number}</span>
                              {room.gender === "male" ? (
                                <Badge className="text-[9px] bg-blue-100 text-blue-700 hover:bg-blue-100 border-0">Писарон</Badge>
                              ) : room.gender === "female" ? (
                                <Badge className="text-[9px] bg-pink-100 text-pink-700 hover:bg-pink-100 border-0">Дӯхтарон</Badge>
                              ) : null}
                            </div>
                          </td>
                          <td className="py-3 text-center text-[13px] font-bold">{room.capacity}</td>
                          <td className="py-3 text-center">
                            {room.freeCount > 0 ? (
                              <span className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold">{room.freeCount}</span>
                            ) : (
                              <span className="text-muted-foreground text-xs">—</span>
                            )}
                          </td>
                          <td className="py-3 text-center">
                            {room.maintenanceCount > 0 ? (
                              <span className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-amber-100 text-amber-700 text-xs font-bold">{room.maintenanceCount}</span>
                            ) : (
                              <span className="text-muted-foreground text-xs">—</span>
                            )}
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground">
                              <ChevronRight className="h-4 w-4" />
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </Panel>
        )}
      </div>

      {/* ── Sliding Sheet for Application Details ── */}
      <Sheet open={!!selectedApp} onOpenChange={(o) => !o && setSelectedApp(null)}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader className="mb-6">
            <SheetTitle>Тафсилоти дархост</SheetTitle>
            <SheetDescription>
              Маълумоти пурраи дархости хобгоҳ аз ҷониби донишҷӯ
            </SheetDescription>
          </SheetHeader>
          
          {selectedApp && (
            <div className="space-y-6">
              <div className="flex flex-col gap-4 p-4 rounded-2xl" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-lg font-bold shrink-0">
                    {selectedApp.profile?.avatar_url ? (
                      <img src={selectedApp.profile.avatar_url} className="h-full w-full rounded-full object-cover" />
                    ) : initials(selectedApp.profile?.last_name, selectedApp.profile?.first_name)}
                  </div>
                  <div>
                    <h3 className="font-bold text-[16px] leading-tight text-foreground">
                      {selectedApp.profile?.last_name} {selectedApp.profile?.first_name}
                    </h3>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 mt-1">
                      <p className="text-[12px] font-mono text-muted-foreground">{selectedApp.student?.student_id_number || selectedApp.student_id?.slice(0, 8)}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedApp.student?.group?.name && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5">{selectedApp.student.group.name}</Badge>
                        )}
                        {selectedApp.student?.course && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5">Курси {selectedApp.student.course}</Badge>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2 pt-3 border-t border-dashed" style={{ borderColor: "hsl(var(--border))" }}>
                  <div className="flex items-start gap-2 text-[12.5px]">
                    <span className="font-semibold text-muted-foreground mt-0.5">Суроға:</span>
                    <span className="text-foreground font-medium leading-tight">{selectedApp.student?.address || "Нишон дода нашудааст"}</span>
                  </div>
                  {selectedApp.student?.id && <ParentInfoRow studentId={selectedApp.student.id} />}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-xl border">
                  <span className="text-[12.5px] font-semibold text-muted-foreground">Ҳолати дархост</span>
                  <Chip accent={selectedApp.status === "submitted" ? "blue" : selectedApp.status === "waitlisted" ? "amber" : "slate"}>
                    {selectedApp.status}
                  </Chip>
                </div>
                
                <div className="flex items-center justify-between p-3 rounded-xl border">
                  <span className="text-[12.5px] font-semibold text-muted-foreground">Санаи пешниҳод</span>
                  <span className="text-[13px] font-bold text-foreground">{new Date(selectedApp.created_at).toLocaleDateString("tg-TJ")}</span>
                </div>
                
                <div className="flex items-center justify-between p-3 rounded-xl border">
                  <span className="text-[12.5px] font-semibold text-muted-foreground">Навъи ҳуҷра</span>
                  <span className="text-[13px] font-bold text-foreground">
                    {selectedApp.preferred_room_type ? `${selectedApp.preferred_room_type}-нафара` : "Номуайян"}
                  </span>
                </div>
                
                <div className="flex items-center justify-between p-3 rounded-xl border">
                  <span className="text-[12.5px] font-semibold text-muted-foreground">Санаи воридшавӣ (пешниҳодӣ)</span>
                  <span className="text-[13px] font-bold text-foreground">{selectedApp.desired_start_date || "—"}</span>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl border">
                  <span className="text-[12.5px] font-semibold text-muted-foreground">Телефон</span>
                  <div className="flex items-center gap-1.5 text-[13px] font-bold text-foreground">
                    <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                    {selectedApp.phone || "—"}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-[13px] font-bold text-foreground px-1">Сабаби дархост</h4>
                <div className="p-4 rounded-xl border text-[13.5px] text-muted-foreground leading-relaxed italic bg-muted/30">
                  {selectedApp.reason ? `"${selectedApp.reason}"` : "Сабаб нишон дода нашудааст."}
                </div>
              </div>

              <div className="pt-4 flex flex-col gap-2">
                <Button className="w-full h-11 rounded-xl" onClick={() => navigate("/dormitory-manager/applications")}>
                  Гузаштан ба идоракунии дархост
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

// Minimal Badge polyfill for the tables if missing in context
function Badge({ children, className, variant = "default" }: { children: React.ReactNode, className?: string, variant?: string }) {
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${
      variant === "outline" ? "text-gray-600 ring-gray-500/10" : "bg-gray-50 text-gray-600 ring-gray-500/10"
    } ${className || ""}`}>
      {children}
    </span>
  );
}
