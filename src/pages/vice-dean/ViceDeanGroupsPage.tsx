import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartBadge } from "@/components/smart";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Users2, GraduationCap, BookOpen, ChevronRight, UserPlus, 
  Loader2, Search, Filter, TrendingUp, UserCheck, 
  ArrowUpRight, Info, ShieldAlert
} from "lucide-react";
import { initials, cn } from "@/lib/utils";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";

interface GroupRow {
  id: string;
  name: string;
  code: string;
  course: number;
  studentCount: number;
  curatorName: string | null;
  avgGpa: number | null;
}

interface StudentRow {
  id: string;
  user_id: string;
  fullName: string;
  studentNumber: string | null;
  status: string | null;
  fundingType: string | null;
  avatar_url?: string | null;
}

export default function ViceDeanGroupsPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { roles } = useAuth();
  
  // Scoped to vice_dean's faculty
  const facultyId = roles.find((r) => r.role === "vice_dean")?.faculty_id || 
                    roles.find((r) => r.role === "dean")?.faculty_id || 
                    roles.find((r) => r.role === "super_admin")?.faculty_id;

  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);

  // 1. Fetch Groups
  const { data: groups = [], isLoading } = useQuery({
    queryKey: ["vice-dean-groups", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data: grps, error: grpsErr } = await supabase
        .from("groups")
        .select("id, name, code, course, curator_id")
        .eq("faculty_id", facultyId!)
        .is("deleted_at", null)
        .order("course")
        .order("name");

      if (grpsErr) throw grpsErr;

      const enriched: GroupRow[] = await Promise.all(
        (grps ?? []).map(async (g) => {
          const [{ data: students }, { data: curator }] = await Promise.all([
            supabase.from("students").select("id").eq("group_id", g.id),
            g.curator_id
              ? supabase.from("profiles").select("first_name, last_name").eq("user_id", g.curator_id).maybeSingle()
              : Promise.resolve({ data: null }),
          ]);
          
          const sids = (students ?? []).map((s) => s.id);
          let avgGpa: number | null = null;
          
          if (sids.length > 0) {
            const { data: results } = await supabase
              .from("final_results")
              .select("final_score")
              .in("student_id", sids);
            const valid = (results ?? []).filter((r) => r.final_score != null);
            if (valid.length > 0)
              avgGpa = valid.reduce((a, r) => a + Number(r.final_score), 0) / valid.length;
          }
          
          return {
            id: g.id,
            name: g.name,
            code: g.code ?? g.name,
            course: g.course,
            studentCount: sids.length,
            curatorName: curator
              ? [curator.last_name, curator.first_name].filter(Boolean).join(" ") || null
              : null,
            avgGpa,
          };
        })
      );
      return enriched;
    },
  });

  const selectedGroup = groups.find(g => g.id === selectedGroupId);

  // 2. Fetch Group Students
  const { data: groupStudents = [], isLoading: studentsLoading } = useQuery({
    queryKey: ["vice-dean-group-students", selectedGroupId],
    enabled: !!selectedGroupId,
    queryFn: async () => {
      const { data: studs, error: studsErr } = await supabase
        .from("students")
        .select("id, user_id, student_id_number, status, funding_type")
        .eq("group_id", selectedGroupId!)
        .is("deleted_at", null);
      
      if (studsErr) throw studsErr;

      const userIds = (studs ?? []).map((s) => s.user_id).filter(Boolean);
      const { data: profs } = userIds.length
        ? await supabase.from("profiles").select("user_id, first_name, last_name, avatar_url").in("user_id", userIds)
        : { data: [] as any[] };
      
      const pMap = new Map((profs ?? []).map((p: any) => [p.user_id, p]));
      
      return (studs ?? []).map((s) => {
        const p = pMap.get(s.user_id);
        return {
          id: s.id,
          user_id: s.user_id,
          fullName: p ? `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || "—" : "—",
          studentNumber: s.student_id_number ?? null,
          status: s.status ?? null,
          fundingType: s.funding_type ?? null,
          avatar_url: p?.avatar_url
        };
      });
    },
  });

  // ── Curator assignment ────────────────────────────────────────────────
  const [curatorDialog, setCuratorDialog] = useState(false);
  const [curatorCandidates, setCuratorCandidates] = useState<{ user_id: string; name: string }[]>([]);
  const [selectedCuratorId, setSelectedCuratorId] = useState<string>("");
  const [savingCurator, setSavingCurator] = useState(false);

  const openCuratorDialog = async () => {
    if (!selectedGroup) return;
    setCuratorDialog(true);
    setSelectedCuratorId("");
    const { data: roles } = await supabase
      .from("user_roles")
      .select("user_id")
      .in("role", ["teacher", "curator"])
      .is("revoked_at", null);
    const ids = Array.from(new Set((roles ?? []).map((r) => r.user_id)));
    if (ids.length === 0) {
      setCuratorCandidates([]);
      return;
    }
    const { data: profs } = await supabase
      .from("profiles")
      .select("user_id, first_name, last_name")
      .in("user_id", ids);
    setCuratorCandidates(
      (profs ?? []).map((p: any) => ({
        user_id: p.user_id,
        name: `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || p.user_id.slice(0, 8),
      })).sort((a, b) => a.name.localeCompare(b.name)),
    );
  };

  const assignCurator = async () => {
    if (!selectedGroup || !selectedCuratorId) return;
    setSavingCurator(true);
    try {
      await supabase
        .from("user_roles")
        .update({ revoked_at: new Date().toISOString() })
        .eq("group_id", selectedGroup.id)
        .eq("role", "curator")
        .is("revoked_at", null);

      const { error: insErr } = await supabase.from("user_roles").insert({
        user_id: selectedCuratorId,
        role: "curator",
        group_id: selectedGroup.id,
      });
      if (insErr) throw insErr;

      const { error: gErr } = await supabase
        .from("groups")
        .update({ curator_id: selectedCuratorId })
        .eq("id", selectedGroup.id);
      if (gErr) throw gErr;

      toast.success("Куратор таъин шуд");
      qc.invalidateQueries({ queryKey: ["vice-dean-groups"] });
      setCuratorDialog(false);
    } catch (e: any) {
      toast.error(e.message ?? "Хатогӣ");
    } finally {
      setSavingCurator(false);
    }
  };

  const filteredGroups = groups.filter(g => {
    const matchesSearch = g.name.toLowerCase().includes(search.toLowerCase()) || 
                          g.curatorName?.toLowerCase().includes(search.toLowerCase()) ||
                          g.code.toLowerCase().includes(search.toLowerCase());
    const matchesCourse = courseFilter === "all" || g.course.toString() === courseFilter;
    return matchesSearch && matchesCourse;
  });

  if (!facultyId && !isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] p-4">
        <div className="premium-card p-12 text-center max-w-md">
          <ShieldAlert className="h-12 w-12 text-rose-500 mx-auto mb-4" />
          <h2 className="text-xl font-black text-slate-900 mb-2 tracking-tight">Дастрасӣ маҳдуд аст</h2>
          <p className="text-slate-500 text-sm font-medium">Маълумоти факултет дар профили шумо ёфт нашуд.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <Users2 className="h-3 w-3 mr-1" />
              Назорати таълимӣ
            </div>
            <h1 className="premium-h1">Гурӯҳҳои факултет</h1>
            <p className="premium-subtitle">Назорати ҷараёни таълим, иштироки донишҷӯён ва кураторон.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/60 backdrop-blur-xl p-2 rounded-2xl border border-white/40 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Ҷустуҷӯи гурӯҳ ё куратор..."
                className="h-10 pl-10 w-[260px] bg-white/80 border-none focus-visible:ring-1 focus-visible:ring-primary/20 transition-all rounded-xl"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="h-6 w-px bg-slate-200 mx-1" />
            <Select value={courseFilter} onValueChange={setCourseFilter}>
              <SelectTrigger className="h-10 w-32 border-none bg-white/80 rounded-xl focus:ring-0">
                <SelectValue placeholder="Курс" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-slate-100 shadow-2xl">
                <SelectItem value="all">Ҳама курсҳо</SelectItem>
                {[1, 2, 3, 4, 5].map(c => (
                  <SelectItem key={c} value={c.toString()}>{c}-ум курс</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* ── Stats ──────────────────────────────────────────── */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {[
            { label: "Ҷамъи гурӯҳҳо", value: groups.length, icon: Users2, color: "blue" },
            { label: "Донишҷӯён", value: groups.reduce((a, b) => a + b.studentCount, 0), icon: GraduationCap, color: "violet" },
            { label: "GPA Миёна", value: (groups.reduce((a, b) => a + (b.avgGpa || 0), 0) / (groups.filter(g => g.avgGpa).length || 1)).toFixed(1), icon: TrendingUp, color: "emerald" },
          ].map((s) => (
            <div key={s.label} className="premium-card p-5 group hover:shadow-xl transition-all">
              <div className={cn(
                "w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg mb-3 shrink-0",
                s.color === "blue" ? "bg-blue-500" :
                s.color === "violet" ? "bg-violet-500" :
                "bg-emerald-500"
              )}>
                <s.icon className="h-5 w-5" />
              </div>
              <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{s.label}</p>
              <p className="text-2xl font-black mt-1">{isLoading ? "—" : s.value}</p>
            </div>
          ))}
        </div>

        {/* ── Groups Grid ───────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {isLoading ? (
            Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-44 rounded-[2rem]" />)
          ) : filteredGroups.length === 0 ? (
            <div className="col-span-full premium-card py-24 text-center">
               <Users2 className="h-12 w-12 text-slate-100 mx-auto mb-4" />
               <p className="text-muted-foreground italic">Гурӯҳҳо ёфт нашуданд</p>
            </div>
          ) : (
            filteredGroups.map((g) => (
              <div 
                key={g.id} 
                onClick={() => setSelectedGroupId(g.id)}
                className="premium-card p-6 group hover:border-primary/20 hover:shadow-2xl transition-all relative overflow-hidden cursor-pointer bg-white/70"
              >
                <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-10 transition-opacity">
                  <Users2 className="h-24 w-24 text-primary" />
                </div>

                <div className="flex items-start justify-between mb-6">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-primary text-white flex items-center justify-center font-black text-lg shadow-xl shadow-indigo-500/20 transition-transform group-hover:scale-110">
                      {g.course}
                    </div>
                    <div>
                      <h3 className="font-black text-lg tracking-tight group-hover:text-primary transition-colors">
                        {g.name}
                      </h3>
                      <div className="flex items-center gap-2 mt-1">
                        <SmartBadge variant="neutral" className="text-[9px] font-mono">{g.code}</SmartBadge>
                        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">{g.course}-ум курс</span>
                      </div>
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center group-hover:bg-primary/5 transition-colors">
                    <ArrowUpRight className="h-5 w-5 text-slate-300 group-hover:text-primary transition-all" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-6 border-t border-slate-50">
                  <div className="space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Куратор</p>
                    <div className="flex items-center gap-2">
                       <UserCheck className="h-3.5 w-3.5 text-primary" />
                       <span className={cn("text-xs font-bold truncate", !g.curatorName && "text-muted-foreground italic")}>
                         {g.curatorName ?? "Таъин нашудааст"}
                       </span>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground text-right">Натиҷаҳо</p>
                    <div className="flex items-center justify-end gap-3">
                       <div className="flex items-center gap-1.5">
                          <GraduationCap className="h-3.5 w-3.5 text-emerald-500" />
                          <span className="text-xs font-black">{g.studentCount}</span>
                       </div>
                       <div className={cn(
                         "h-6 px-2 rounded-lg flex items-center justify-center text-[10px] font-black border",
                         !g.avgGpa ? "bg-slate-50 text-slate-400 border-slate-100" :
                         g.avgGpa >= 76 ? "bg-emerald-50 text-emerald-600 border-emerald-100" :
                         "bg-amber-50 text-amber-600 border-amber-100"
                       )}>
                         GPA: {g.avgGpa?.toFixed(1) ?? "—"}
                       </div>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* ── Group Detail Sheet ─────────────────────────────────────────────── */}
      <Sheet open={!!selectedGroupId} onOpenChange={(o) => !o && setSelectedGroupId(null)}>
        <SheetContent className="w-full sm:max-w-2xl premium-glass border-l border-white/20 p-0 overflow-hidden outline-none flex flex-col">
          {selectedGroup && (
            <>
              <div className="p-8 bg-gradient-to-br from-indigo-500/10 to-primary/5 border-b border-white/40">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-6">
                    <div className="w-16 h-16 rounded-[22px] bg-indigo-600 text-white flex items-center justify-center shadow-2xl shadow-indigo-600/30 shrink-0">
                      <Users2 className="h-8 w-8" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-3 mb-1.5">
                        <h2 className="text-2xl font-black tracking-tight leading-none truncate">{selectedGroup.name}</h2>
                        <SmartBadge variant="neutral" className="text-[9px] px-2 py-0.5 font-mono">{selectedGroup.code}</SmartBadge>
                      </div>
                      <p className="text-sm text-muted-foreground font-medium leading-relaxed">
                        {selectedGroup.course}-ум курс · {selectedGroup.studentCount} донишҷӯ
                      </p>
                    </div>
                  </div>
                  <Button size="sm" onClick={openCuratorDialog} className="premium-shadow gap-2 h-10 px-5 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-700">
                    <UserPlus className="h-4 w-4" />
                    {selectedGroup.curatorName ? "Тағйири куратор" : "Таъини куратор"}
                  </Button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-8 space-y-6 custom-scrollbar">
                 <div className="grid grid-cols-2 gap-4">
                    <div className="premium-card p-5 bg-white/40 border-white/60">
                       <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1">Куратори гурӯҳ</p>
                       <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-indigo-600/10 text-indigo-600 flex items-center justify-center">
                             <UserCheck className="h-4 w-4" />
                          </div>
                          <span className="text-sm font-bold">{selectedGroup.curatorName ?? "Таъин нашудааст"}</span>
                       </div>
                    </div>
                    <div className="premium-card p-5 bg-white/40 border-white/60">
                       <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1">Нишондиҳандаи GPA</p>
                       <div className="flex items-center gap-3">
                          <div className={cn(
                            "w-8 h-8 rounded-full flex items-center justify-center",
                            !selectedGroup.avgGpa ? "bg-slate-100 text-slate-400" : "bg-emerald-100 text-emerald-600"
                          )}>
                             <TrendingUp className="h-4 w-4" />
                          </div>
                          <span className="text-sm font-black">{selectedGroup.avgGpa?.toFixed(1) ?? "0.0"}</span>
                       </div>
                    </div>
                 </div>

                 <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                       <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 flex items-center gap-2">
                          <GraduationCap className="h-3 w-3" /> Рӯйхати донишҷӯён
                       </h4>
                       <span className="text-[10px] font-black bg-indigo-600/10 text-indigo-600 px-3 py-1 rounded-full">
                          {selectedGroup.studentCount} нафар
                       </span>
                    </div>

                    {studentsLoading ? (
                      <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}</div>
                    ) : groupStudents.length === 0 ? (
                      <div className="py-20 text-center bg-slate-50/50 rounded-3xl border border-dashed border-slate-200">
                         <GraduationCap className="h-10 w-10 text-slate-100 mx-auto mb-3" />
                         <p className="text-xs text-muted-foreground italic">Донишҷӯён ёфт нашуданд</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {groupStudents.map((s, idx) => (
                          <div 
                            key={s.id}
                            onClick={() => {
                              setSelectedGroupId(null);
                              navigate(`/vice-dean/students/${s.id}`);
                            }}
                            className="flex items-center gap-4 p-4 rounded-2xl bg-white border border-slate-100 hover:border-indigo-600/20 hover:shadow-xl transition-all cursor-pointer group/s"
                          >
                            <div className="text-[10px] font-black text-slate-300 w-4">{idx + 1}</div>
                            <Avatar className="h-11 w-11 rounded-xl border border-slate-100 group-hover/s:border-indigo-600/20 transition-colors">
                              <AvatarFallback className="bg-slate-50 text-indigo-600 text-xs font-black">
                                {initials(s.fullName.split(" ")[1], s.fullName.split(" ")[0])}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-bold truncate group-hover/s:text-indigo-600 transition-colors">{s.fullName}</p>
                              <div className="flex items-center gap-2 mt-0.5">
                                 <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-tight">{s.studentNumber || "ID: —"}</span>
                                 <span className="w-1 h-1 rounded-full bg-slate-200" />
                                 <span className="text-[9px] font-bold text-indigo-600 uppercase tracking-tight">{s.fundingType === "contract" ? "Шартнома" : "Буҷавӣ"}</span>
                              </div>
                            </div>
                            <SmartBadge variant={s.status === "active" ? "success" : "neutral"} className="text-[8px] uppercase">
                              {s.status === "active" ? "Фаъол" : s.status ?? "—"}
                            </SmartBadge>
                            <ChevronRight className="h-4 w-4 text-slate-300 group-hover/s:text-indigo-600 transition-all" />
                          </div>
                        ))}
                      </div>
                    )}
                 </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* ── Assign Curator Dialog ──────────────────────────────────────── */}
      <Dialog open={curatorDialog} onOpenChange={setCuratorDialog}>
        <DialogContent className="max-w-md premium-glass border-white/40 p-0 overflow-hidden outline-none">
          <div className="p-8 bg-indigo-600/5 border-b border-indigo-600/10 flex items-center gap-4">
             <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/20">
                <UserCheck className="h-6 w-6" />
             </div>
             <div>
                <DialogTitle className="text-xl font-black">Таъини куратор</DialogTitle>
                <p className="text-[10px] text-muted-foreground font-black uppercase tracking-widest mt-0.5">Идоракунии ҳайат</p>
             </div>
          </div>
          
          <div className="p-8 space-y-6">
             <div className="p-5 bg-indigo-50/50 rounded-2xl border border-indigo-100 flex gap-4">
                <Info className="h-5 w-5 text-indigo-600 shrink-0 mt-0.5" />
                <p className="text-xs text-indigo-700 leading-relaxed font-medium">
                  Интихоби куратори нав куратори қаблии ин гурӯҳро ба таври худкор хориҷ мекунад.
                </p>
             </div>

             <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Интихоби омӯзгор</label>
                <Select value={selectedCuratorId} onValueChange={setSelectedCuratorId}>
                  <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold">
                    <SelectValue placeholder="Омӯзгорро интихоб кунед" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-slate-100 shadow-2xl">
                    {curatorCandidates.map((c) => (
                      <SelectItem key={c.user_id} value={c.user_id} className="font-bold py-3 text-sm">{c.name}</SelectItem>
                    ))}
                    {curatorCandidates.length === 0 && (
                      <div className="p-4 text-center text-xs text-muted-foreground italic">Омӯзгорон ёфт нашуданд</div>
                    )}
                  </SelectContent>
                </Select>
             </div>
          </div>

          <DialogFooter className="p-8 bg-slate-50/50 border-t border-slate-100 flex items-center gap-3">
             <Button variant="outline" onClick={() => setCuratorDialog(false)} className="h-11 px-6 rounded-xl font-black text-xs uppercase tracking-widest">
                Бекор
             </Button>
             <Button onClick={assignCurator} disabled={!selectedCuratorId || savingCurator} className="h-11 px-8 rounded-xl premium-shadow font-black text-xs uppercase tracking-widest gap-2 bg-indigo-600 hover:bg-indigo-700">
                {savingCurator ? <Loader2 className="h-4 w-4 animate-spin" /> : "Тасдиқ ва сабт"}
             </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
