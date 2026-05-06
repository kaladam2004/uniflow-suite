import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartBadge } from "@/components/smart";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Users2, GraduationCap, BookOpen, ChevronRight, UserPlus, Loader2, Search, Filter, TrendingUp, UserCheck } from "lucide-react";
import { initials } from "@/lib/utils";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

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
}

export default function DeanGroupsPage() {
  const navigate = useNavigate();
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;

  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Sheet state
  const [selectedGroup, setSelectedGroup] = useState<GroupRow | null>(null);
  const [groupStudents, setGroupStudents] = useState<StudentRow[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(false);

  useEffect(() => {
    if (!facultyId) return;
    (async () => {
      try {
        setLoading(true);
        const { data: grps } = await supabase
          .from("groups")
          .select("id, name, code, course, curator_id")
          .eq("faculty_id", facultyId)
          .is("deleted_at", null)
          .order("course")
          .order("name");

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
        setGroups(enriched);
      } catch (error: any) {
        toast.error("Хатогӣ ҳангоми боргузории гурӯҳҳо: " + error.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [facultyId]);

  const openGroup = async (g: GroupRow) => {
    setSelectedGroup(g);
    setStudentsLoading(true);
    const { data: studs } = await supabase
      .from("students")
      .select("id, user_id, student_id_number, status, funding_type")
      .eq("group_id", g.id)
      .is("deleted_at", null)
      .order("created_at");
    const userIds = (studs ?? []).map((s) => s.user_id).filter(Boolean);
    const { data: profs } = userIds.length
      ? await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds)
      : { data: [] as any[] };
    const pMap = new Map((profs ?? []).map((p: any) => [p.user_id, p]));
    setGroupStudents(
      (studs ?? []).map((s) => {
        const p = pMap.get(s.user_id);
        return {
          id: s.id,
          user_id: s.user_id,
          fullName: p ? `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || "—" : "—",
          studentNumber: s.student_id_number ?? null,
          status: s.status ?? null,
          fundingType: s.funding_type ?? null,
        };
      })
    );
    setStudentsLoading(false);
  };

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
      const cand = curatorCandidates.find((c) => c.user_id === selectedCuratorId);
      const updatedName = cand?.name ?? null;
      setGroups((prev) => prev.map((g) => g.id === selectedGroup.id ? { ...g, curatorName: updatedName } : g));
      setSelectedGroup({ ...selectedGroup, curatorName: updatedName });
      setCuratorDialog(false);
    } catch (e: any) {
      toast.error(e.message ?? "Хатогӣ");
    } finally {
      setSavingCurator(false);
    }
  };

  const filteredGroups = groups.filter(g => 
    g.name.toLowerCase().includes(search.toLowerCase()) || 
    g.curatorName?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <Users2 className="h-3 w-3 mr-1" />
              Идоракунии гурӯҳҳо
            </div>
            <h1 className="premium-h1">Гурӯҳҳои факултет</h1>
            <p className="premium-subtitle">Назорати кураторон, миқдори донишҷӯён ва рейтингҳои гурӯҳӣ.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Ҷустуҷӯи гурӯҳ ё куратор..."
                className="h-10 pl-10 w-[280px] bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20 transition-all"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* ── Groups Table ───────────────────────────────────── */}
        <div className="premium-card overflow-hidden">
          <div className="p-5 border-b flex items-center justify-between bg-white/50 backdrop-blur-sm">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary text-white rounded-lg shadow-lg shadow-primary/10">
                <Users2 className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-sm">Рӯйхати умумии гурӯҳҳо</h3>
            </div>
            <div className="flex items-center gap-2">
              <SmartBadge variant="neutral" className="text-[10px]">Ҳамагӣ: {groups.length}</SmartBadge>
            </div>
          </div>
          
          <div className="overflow-x-auto">
            <table className="smart-table w-full">
              <thead>
                <tr>
                  <th>Гурӯҳ</th>
                  <th className="text-center">Курс</th>
                  <th className="text-center">Донишҷӯён</th>
                  <th>Куратор</th>
                  <th className="text-right">GPA</th>
                  <th className="w-10"></th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i}>
                      <td><Skeleton className="h-4 w-32" /></td>
                      <td className="text-center"><Skeleton className="h-4 w-8 mx-auto" /></td>
                      <td className="text-center"><Skeleton className="h-4 w-12 mx-auto" /></td>
                      <td><Skeleton className="h-4 w-40" /></td>
                      <td className="text-right"><Skeleton className="h-4 w-10 ml-auto" /></td>
                      <td></td>
                    </tr>
                  ))
                ) : filteredGroups.length === 0 ? (
                  <tr><td colSpan={6} className="py-20 text-center text-muted-foreground italic">Гурӯҳҳо ёфт нашуданд</td></tr>
                ) : (
                  filteredGroups.map((r) => (
                    <tr key={r.id} className="group transition-colors hover:bg-slate-50/50 cursor-pointer" onClick={() => openGroup(r)}>
                      <td>
                        <div className="flex flex-col">
                           <span className="font-bold text-sm group-hover:text-primary transition-colors">{r.name}</span>
                           <span className="text-[10px] text-muted-foreground font-mono">{r.code}</span>
                        </div>
                      </td>
                      <td className="text-center">
                         <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-50 text-[11px] font-black text-slate-600">
                           {r.course}
                         </span>
                      </td>
                      <td className="text-center">
                         <div className="flex items-center justify-center gap-1.5">
                            <GraduationCap className="h-3 w-3 text-slate-400" />
                            <span className="text-sm font-bold text-slate-700">{r.studentCount}</span>
                         </div>
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                           <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center">
                              <UserCheck className="h-3 w-3 text-slate-500" />
                           </div>
                           <span className={cn("text-xs font-medium", !r.curatorName && "text-muted-foreground italic")}>
                             {r.curatorName ?? "Таъин нашудааст"}
                           </span>
                        </div>
                      </td>
                      <td className="text-right">
                        {r.avgGpa == null ? (
                          <span className="text-muted-foreground text-[10px]">—</span>
                        ) : (
                          <div className={cn(
                            "inline-flex items-center justify-center h-7 px-3 rounded-xl font-black text-[10px]",
                            r.avgGpa >= 76 ? "bg-emerald-50 text-emerald-600" :
                            r.avgGpa >= 70 ? "bg-blue-50 text-blue-600" :
                            r.avgGpa >= 50 ? "bg-amber-50 text-amber-600" :
                            "bg-rose-50 text-rose-600",
                          )}>
                            {r.avgGpa.toFixed(1)}
                          </div>
                        )}
                      </td>
                      <td className="text-right">
                         <ChevronRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-all -translate-x-2 group-hover:translate-x-0" />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {/* ── Group detail sheet ─────────────────────────────────────────────── */}
      <Sheet open={!!selectedGroup} onOpenChange={(o) => !o && setSelectedGroup(null)}>
        <SheetContent className="w-full sm:max-w-2xl overflow-y-auto premium-glass border-l border-white/20">
          {selectedGroup && (
            <div className="animate-in fade-in slide-in-from-right-4 duration-500">
              <SheetHeader className="mb-8">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                       <span className="px-2 py-0.5 rounded bg-primary text-white text-[10px] font-black uppercase tracking-tighter">
                          Гурӯҳи {selectedGroup.course}-ум курс
                       </span>
                    </div>
                    <SheetTitle className="text-2xl font-black tracking-tight">{selectedGroup.name}</SheetTitle>
                    <div className="text-xs text-muted-foreground mt-2 font-medium flex items-center gap-3">
                       <span className="flex items-center gap-1"><BookOpen className="h-3 w-3" /> {selectedGroup.code}</span>
                       {selectedGroup.curatorName && <span className="flex items-center gap-1"><UserCheck className="h-3 w-3" /> {selectedGroup.curatorName}</span>}
                    </div>
                  </div>
                  <Button size="sm" onClick={openCuratorDialog} className="premium-shadow gap-2 h-9 px-4 text-xs font-bold">
                    <UserPlus className="h-4 w-4" />
                    {selectedGroup.curatorName ? "Тағйир" : "Таъин"}
                  </Button>
                </div>
              </SheetHeader>

              <div className="grid grid-cols-3 gap-4 mb-8">
                <div className="premium-card p-4 bg-blue-50/30 border-blue-100/50">
                   <p className="text-[10px] font-bold text-blue-600 uppercase tracking-widest mb-1">Донишҷӯён</p>
                   <p className="text-2xl font-black text-blue-700">{selectedGroup.studentCount}</p>
                </div>
                <div className="premium-card p-4 bg-violet-50/30 border-violet-100/50">
                   <p className="text-[10px] font-bold text-violet-600 uppercase tracking-widest mb-1">Курс</p>
                   <p className="text-2xl font-black text-violet-700">{selectedGroup.course}</p>
                </div>
                <div className={cn(
                   "premium-card p-4 border-opacity-50",
                   selectedGroup.avgGpa && selectedGroup.avgGpa >= 76 ? "bg-emerald-50/30 border-emerald-100" : "bg-amber-50/30 border-amber-100"
                )}>
                   <p className={cn(
                     "text-[10px] font-bold uppercase tracking-widest mb-1",
                     selectedGroup.avgGpa && selectedGroup.avgGpa >= 76 ? "text-emerald-600" : "text-amber-600"
                   )}>GPA Миёна</p>
                   <p className={cn(
                     "text-2xl font-black",
                     selectedGroup.avgGpa && selectedGroup.avgGpa >= 76 ? "text-emerald-700" : "text-amber-700"
                   )}>{selectedGroup.avgGpa?.toFixed(1) ?? "—"}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 mb-4">
                 <h3 className="text-sm font-black uppercase tracking-tight">Донишҷӯёни гурӯҳ</h3>
                 <div className="flex-1 h-px bg-slate-100" />
              </div>

              {studentsLoading ? (
                <div className="space-y-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
              ) : groupStudents.length === 0 ? (
                <div className="premium-empty">
                   <div className="premium-empty-icon"><GraduationCap className="h-8 w-8" /></div>
                   <p className="premium-empty-title">Донишҷӯ нест</p>
                   <p className="premium-empty-subtitle">Дар ин гурӯҳ ягон донишҷӯ сабт нашудааст.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {groupStudents.map((s, idx) => (
                    <button
                      key={s.id}
                      onClick={() => {
                        setSelectedGroup(null);
                        navigate(`/shared/students/${s.id}`);
                      }}
                      className="w-full flex items-center gap-4 p-4 premium-card border-transparent hover:border-primary/20 hover:shadow-lg transition-all text-left group"
                    >
                      <div className="text-[10px] font-black text-slate-300 w-4">{idx + 1}</div>
                      <Avatar className="h-10 w-10 shrink-0 ring-2 ring-white shadow-sm">
                        <AvatarFallback className="bg-primary/5 text-primary text-xs font-black">
                          {initials(s.fullName.split(" ")[1], s.fullName.split(" ")[0])}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-sm group-hover:text-primary transition-colors">
                          {s.fullName}
                        </div>
                        {s.studentNumber && (
                          <div className="text-[10px] font-mono text-muted-foreground mt-0.5">{s.studentNumber}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <SmartBadge variant={s.status === "active" ? "success" : s.status === "expelled" ? "danger" : "neutral"} className="text-[9px]">
                          {s.status === "active" ? "Фаъол" : s.status ?? "—"}
                        </SmartBadge>
                        <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-primary transition-colors" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* ── Assign Curator dialog ──────────────────────────────────────── */}
      <Dialog open={curatorDialog} onOpenChange={setCuratorDialog}>
        <DialogContent className="max-w-md premium-glass border-white/40">
          <DialogHeader>
            <DialogTitle className="text-xl font-black">Куратор таъин кардан</DialogTitle>
          </DialogHeader>
          <div className="py-6 space-y-4">
             <div className="p-4 bg-blue-50 text-blue-700 rounded-2xl border border-blue-100 flex gap-3">
                <Users2 className="h-5 w-5 shrink-0 mt-0.5" />
                <p className="text-xs leading-relaxed font-medium">
                  Як куратор танҳо ба як гурӯҳ таъин мешавад. Кураторҳои қаблии ин гурӯҳ автоматӣ бекор мешаванд.
                </p>
             </div>
            <div className="space-y-2">
               <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground px-1">Интихоби омӯзгор</label>
               <Select value={selectedCuratorId} onValueChange={setSelectedCuratorId}>
                <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200">
                   <SelectValue placeholder="Кураторро интихоб кунед" />
                </SelectTrigger>
                <SelectContent className="rounded-xl overflow-hidden shadow-2xl">
                  {curatorCandidates.map((c) => (
                    <SelectItem key={c.user_id} value={c.user_id} className="text-sm py-2.5">{c.name}</SelectItem>
                  ))}
                  {curatorCandidates.length === 0 && (
                    <div className="px-3 py-4 text-center text-sm text-muted-foreground italic">Номзад нест</div>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setCuratorDialog(false)} className="rounded-xl h-11 px-6 font-bold text-xs">Бекор</Button>
            <Button onClick={assignCurator} disabled={!selectedCuratorId || savingCurator} className="premium-shadow rounded-xl h-11 px-8 font-bold text-xs">
              {savingCurator ? <Loader2 className="h-4 w-4 animate-spin" /> : "Тасдиқ ва сабт"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
