import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { 
  Users2, 
  GraduationCap, 
  ChevronRight, 
  UserPlus, 
  Loader2, 
  Search, 
  Filter, 
  TrendingUp, 
  UserCheck,
  ArrowRight,
  ShieldAlert
} from "lucide-react";
import { initials, cn } from "@/lib/utils";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

interface GroupRow {
  id: string;
  name: string;
  code: string;
  course: number;
  studentCount: number;
  curatorName: string | null;
  curator_id: string | null;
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
  const { roles } = useAuth();
  
  // Get facultyId from vice_dean role, or dean/super_admin if not found
  const facultyId = roles.find((r) => r.role === "vice_dean")?.faculty_id || 
                    roles.find((r) => r.role === "dean")?.faculty_id || 
                    roles.find((r) => r.role === "super_admin")?.faculty_id;

  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Sheet state
  const [selectedGroup, setSelectedGroup] = useState<GroupRow | null>(null);
  const [groupStudents, setGroupStudents] = useState<StudentRow[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(false);

  // 1. Fetch Groups (Logic exactly like Dean's page)
  const fetchGroups = async () => {
    if (!facultyId) return;
    try {
      setLoading(true);
      const { data: grps, error: grpsErr } = await supabase
        .from("groups")
        .select("id, name, code, course, curator_id")
        .eq("faculty_id", facultyId)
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
              ? `${curator.last_name} ${curator.first_name}`.trim()
              : null,
            curator_id: g.curator_id,
            avgGpa,
          };
        })
      );
      setGroups(enriched);
    } catch (error: any) {
      toast.error("Хатогӣ: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGroups();
  }, [facultyId]);

  // 2. Fetch Group Students
  const openGroup = async (g: GroupRow) => {
    setSelectedGroup(g);
    setStudentsLoading(true);
    try {
      const { data: studs } = await supabase
        .from("students")
        .select("id, user_id, student_id_number, status, funding_type")
        .eq("group_id", g.id)
        .is("deleted_at", null)
        .order("created_at");

      const userIds = (studs ?? []).map((s) => s.user_id).filter(Boolean);
      const { data: profs } = userIds.length
        ? await supabase.from("profiles").select("user_id, first_name, last_name, avatar_url").in("user_id", userIds)
        : { data: [] };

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
            avatar_url: p?.avatar_url
          };
        })
      );
    } catch (error: any) {
      toast.error("Хатогӣ: " + error.message);
    } finally {
      setStudentsLoading(false);
    }
  };

  // 3. Curator Assignment Logic
  const [curatorDialog, setCuratorDialog] = useState(false);
  const [curatorCandidates, setCuratorCandidates] = useState<{ user_id: string; name: string }[]>([]);
  const [selectedCuratorId, setSelectedCuratorId] = useState<string>("");
  const [savingCurator, setSavingCurator] = useState(false);

  const openCuratorDialog = async () => {
    if (!selectedGroup) return;
    setCuratorDialog(true);
    setSelectedCuratorId(selectedGroup.curator_id || "");
    try {
      const { data: rolesData } = await supabase
        .from("user_roles")
        .select("user_id")
        .in("role", ["teacher", "curator"])
        .is("revoked_at", null);

      const ids = Array.from(new Set((rolesData ?? []).map((r) => r.user_id)));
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
        })).sort((a, b) => a.name.localeCompare(b.name))
      );
    } catch (error: any) {
      toast.error("Хатогӣ: " + error.message);
    }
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
      fetchGroups();
      setCuratorDialog(false);
    } catch (e: any) {
      toast.error(e.message ?? "Хатогӣ");
    } finally {
      setSavingCurator(false);
    }
  };

  const filteredGroups = groups.filter(g => 
    g.name.toLowerCase().includes(search.toLowerCase()) || 
    g.code.toLowerCase().includes(search.toLowerCase())
  );

  if (!facultyId && !loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] p-4">
        <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center max-w-md shadow-sm">
          <ShieldAlert className="h-12 w-12 text-rose-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-slate-900 mb-2">Дастрасӣ маҳдуд аст</h2>
          <p className="text-slate-500 text-sm">Маълумоти факултет дар профили шумо ёфт нашуд.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white space-y-8 pb-20 p-6 animate-in fade-in duration-500">
      {/* --- Header (Clean Light Mode) --- */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-slate-100 pb-8">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Гурӯҳҳои факултет</h1>
          <p className="text-slate-500 text-sm font-medium">Назорати ҳайати гурӯҳҳо ва маълумоти академӣ.</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input 
              placeholder="Ҷустуҷӯ..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-11 bg-slate-50 border-slate-200 rounded-xl w-64 focus-visible:ring-indigo-500" 
            />
          </div>
          <Button variant="outline" className="h-11 rounded-xl border-slate-200 bg-white hover:bg-slate-50 gap-2 font-bold text-xs uppercase tracking-tight">
            <Filter className="h-4 w-4" />
            Филтр
          </Button>
        </div>
      </div>

      {/* --- Stats Cards --- */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { label: "Гурӯҳҳо", value: groups.length, icon: Users2, color: "text-blue-600", bg: "bg-blue-50" },
          { label: "Донишҷӯён", value: groups.reduce((acc, g) => acc + g.studentCount, 0), icon: GraduationCap, color: "text-indigo-600", bg: "bg-indigo-50" },
          { label: "GPA Миёна", value: (groups.reduce((acc, g) => acc + (g.avgGpa || 0), 0) / (groups.filter(g => g.avgGpa).length || 1)).toFixed(1), icon: TrendingUp, color: "text-emerald-600", bg: "bg-emerald-50" }
        ].map((stat, i) => (
          <div key={i} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex items-center justify-between hover:border-slate-300 transition-colors">
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{stat.label}</p>
              <h3 className="text-3xl font-bold text-slate-900 mt-1">{stat.value}</h3>
            </div>
            <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center", stat.bg)}>
              <stat.icon className={cn("h-6 w-6", stat.color)} />
            </div>
          </div>
        ))}
      </div>

      {/* --- Groups Table --- */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-100">
              <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Гурӯҳ</th>
              <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Курс</th>
              <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Донишҷӯён</th>
              <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Куратор</th>
              <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-right">GPA</th>
              <th className="px-6 py-4 w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              Array.from({ length: 8 }).map((_, i) => (
                <tr key={i}><td colSpan={6} className="px-6 py-4"><div className="h-6 bg-slate-50 animate-pulse rounded-lg" /></td></tr>
              ))
            ) : filteredGroups.length === 0 ? (
              <tr><td colSpan={6} className="px-6 py-20 text-center text-slate-400 italic">Гурӯҳҳо ёфт нашуданд</td></tr>
            ) : filteredGroups.map((r) => (
              <tr 
                key={r.id} 
                className="hover:bg-slate-50/50 transition-colors cursor-pointer group"
                onClick={() => openGroup(r)}
              >
                <td className="px-6 py-4">
                  <div className="flex flex-col">
                    <span className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">{r.name}</span>
                    <span className="text-[10px] text-slate-400 font-bold uppercase">{r.code}</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-center">
                  <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 text-[11px] font-bold text-slate-600 border border-slate-200/50">
                    {r.course}
                  </span>
                </td>
                <td className="px-6 py-4 text-center">
                  <span className="text-sm font-bold text-slate-700">{r.studentCount}</span>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <UserCheck className="h-3.5 w-3.5 text-indigo-500" />
                    <span className={cn(
                      "text-xs font-bold",
                      r.curatorName ? "text-slate-600" : "text-slate-400 italic"
                    )}>
                      {r.curatorName || "Таъин нашудааст"}
                    </span>
                  </div>
                </td>
                <td className="px-6 py-4 text-right">
                  <span className={cn(
                    "px-2.5 py-1 rounded-lg text-[10px] font-bold border",
                    !r.avgGpa ? "bg-slate-50 text-slate-400 border-slate-100" :
                    r.avgGpa >= 90 ? "bg-emerald-50 text-emerald-600 border-emerald-100" : 
                    r.avgGpa >= 70 ? "bg-indigo-50 text-indigo-600 border-indigo-100" : "bg-amber-50 text-amber-600 border-amber-100"
                  )}>
                    {r.avgGpa ? r.avgGpa.toFixed(1) : "—"}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-indigo-600 transition-all group-hover:translate-x-1" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* --- Student List Sheet --- */}
      <Sheet open={!!selectedGroup} onOpenChange={(o) => !o && setSelectedGroup(null)}>
        <SheetContent className="w-full sm:max-w-2xl bg-white border-l border-slate-200 shadow-2xl p-0 flex flex-col">
          {selectedGroup && (
            <>
              <div className="p-8 border-b border-slate-100 bg-slate-50/50">
                <SheetHeader>
                  <div className="flex items-center justify-between mb-4">
                    <Badge className="bg-indigo-600 hover:bg-indigo-600 text-white border-none text-[10px] font-bold px-3 py-1">
                      Гурӯҳи {selectedGroup.name}
                    </Badge>
                    <Button size="sm" onClick={openCuratorDialog} className="bg-white text-indigo-600 border border-slate-200 hover:bg-indigo-50 font-bold text-[10px] gap-2 h-9 px-4 rounded-xl">
                      <UserPlus className="h-4 w-4" />
                      {selectedGroup.curatorName ? "Тағйири куратор" : "Таъини куратор"}
                    </Button>
                  </div>
                  <SheetTitle className="text-2xl font-bold text-slate-900 tracking-tight">Донишҷӯёни гурӯҳ</SheetTitle>
                  <p className="text-slate-500 text-sm mt-1">Рӯйхати донишҷӯён ва маълумоти онҳо.</p>
                </SheetHeader>
              </div>

              <div className="flex-1 overflow-y-auto p-8 space-y-3">
                {studentsLoading ? (
                  Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-16 bg-slate-50 animate-pulse rounded-xl" />)
                ) : groupStudents.length === 0 ? (
                  <div className="text-center py-20 text-slate-400 italic">Донишҷӯён ёфт нашуданд</div>
                ) : groupStudents.map((s, idx) => (
                  <div 
                    key={s.id}
                    className="flex items-center gap-4 p-4 bg-white border border-slate-100 rounded-2xl hover:border-indigo-100 transition-all shadow-sm group"
                  >
                    <div className="text-[10px] font-bold text-slate-300 w-4 text-center">{idx + 1}</div>
                    <Avatar className="h-10 w-10 border border-slate-200">
                      <AvatarFallback className="bg-slate-100 text-slate-500 font-bold text-xs uppercase">
                        {initials(s.fullName.split(" ")[1], s.fullName.split(" ")[0])}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-slate-800 text-sm truncate">{s.fullName}</h4>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">ID: {s.studentNumber || "—"}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className={cn(
                        "rounded-lg font-bold text-[8px] border-none px-2 py-1",
                        s.status === "active" ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500"
                      )}>
                        {s.status === "active" ? "ФАЪОЛ" : (s.status || "—").toUpperCase()}
                      </Badge>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={() => {
                          setSelectedGroup(null);
                          navigate(`/vice-dean/students/${s.id}`);
                        }}
                        className="h-8 px-3 rounded-lg border-slate-200 text-indigo-600 hover:bg-indigo-50 hover:border-indigo-100 font-bold text-[10px] gap-2"
                      >
                        ДИДАН
                        <ArrowRight className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* --- Curator Dialog --- */}
      <Dialog open={curatorDialog} onOpenChange={setCuratorDialog}>
        <DialogContent className="max-w-md bg-white border border-slate-200 rounded-[2rem] shadow-2xl p-8">
          <DialogHeader className="mb-6">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
              <UserCheck className="h-6 w-6" />
            </div>
            <DialogTitle className="text-2xl font-bold text-slate-900 tracking-tight">Таъини куратор</DialogTitle>
          </DialogHeader>

          <div className="space-y-6">
            <div className="space-y-2">
              <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 px-1">Гурӯҳ</label>
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 font-bold text-slate-900">
                {selectedGroup?.name}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 px-1">Интихоби Омӯзгор</label>
              <Select value={selectedCuratorId} onValueChange={setSelectedCuratorId}>
                <SelectTrigger className="h-12 rounded-2xl border-slate-200 shadow-sm font-bold text-slate-700">
                  <SelectValue placeholder="Омӯзгорро интихоб кунед" />
                </SelectTrigger>
                <SelectContent className="rounded-2xl border-slate-200 shadow-2xl">
                  {curatorCandidates.map((c) => (
                    <SelectItem key={c.user_id} value={c.user_id} className="font-bold py-3">{c.name}</SelectItem>
                  ))}
                  {curatorCandidates.length === 0 && (
                     <div className="p-4 text-center text-slate-400 italic text-sm">Номзадҳо ёфт нашуданд</div>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter className="gap-3 mt-8">
            <Button variant="ghost" onClick={() => setCuratorDialog(false)} className="rounded-2xl h-12 px-6 font-bold text-xs uppercase tracking-widest text-slate-500">Бекор</Button>
            <Button 
              onClick={assignCurator}
              disabled={!selectedCuratorId || savingCurator}
              className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl h-12 px-8 font-bold text-xs uppercase tracking-widest shadow-lg shadow-indigo-200"
            >
              {savingCurator ? <Loader2 className="h-4 w-4 animate-spin" /> : "Сабт кардан"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
