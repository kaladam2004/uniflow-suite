import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartBadge, useConfirm } from "@/components/smart";
import {
  Building2, Plus, Edit, Trash2, Search, Users, BookOpen,
  ChevronRight, Loader2, GraduationCap, Users2, Layers,
  ExternalLink, UserCheck, LayoutGrid, ArrowLeft, MoreHorizontal,
  Mail, Phone, Calendar, User, MapPin, Briefcase, 
  ArrowUpRight, Download, Filter, Maximize2, MoreVertical,
  Activity, ShieldCheck, Zap, X, Globe, Star, Info
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { cn, initials } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function RectorFacultiesPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { confirm, dialog } = useConfirm();

  const [search, setSearch] = useState("");
  const [selectedFacId, setSelectedFacId] = useState<string | null>(null);

  // --- Data Fetching ---
  const { data: faculties = [], isLoading } = useQuery({
    queryKey: ["rector-faculties-master"],
    queryFn: async () => {
      const { data } = await supabase.from("faculties").select("*").is("deleted_at", null).order("code");
      return data ?? [];
    },
  });

  const selectedFac = faculties.find((f: any) => f.id === selectedFacId);

  const { data: facDetails, isLoading: detailsLoading } = useQuery({
    queryKey: ["rector-fac-intel-hub-v4", selectedFacId],
    enabled: !!selectedFacId,
    queryFn: async () => {
      // 1. Get Depts and Groups
      const [{ data: depts }, { data: groups }] = await Promise.all([
        supabase.from("departments").select("*, faculties(name_tg)").eq("faculty_id", selectedFacId!).is("deleted_at", null),
        supabase.from("groups").select("*, faculties(name_tg)").eq("faculty_id", selectedFacId!).is("deleted_at", null)
      ]);

      const deptIds = depts?.map(d => d.id) || [];
      const groupIds = groups?.map(g => g.id) || [];

      // 2. Get Teacher IDs (Safest approach: Separate queries or broad role fetch)
      // Fetch all roles for teachers that might belong to this faculty or its depts
      const { data: teacherRoles } = await supabase
        .from("user_roles")
        .select("user_id, faculty_id, department_id")
        .eq("role", "teacher")
        .is("revoked_at", null);
      
      const filteredTeacherIds = Array.from(new Set(
        (teacherRoles || [])
          .filter(r => r.faculty_id === selectedFacId || (r.department_id && deptIds.includes(r.department_id)))
          .map(r => r.user_id)
      ));

      let teachers: any[] = [];
      if (filteredTeacherIds.length > 0) {
        const { data: tp } = await supabase
          .from("profiles")
          .select("*")
          .in("user_id", filteredTeacherIds)
          .is("deleted_at", null);
        teachers = (tp || []).map(p => ({ ...p, id: p.user_id }));
      }

      // 3. Get Student IDs (Linked to any group of this faculty)
      let students: any[] = [];
      if (groupIds.length > 0) {
        const { data: studentRoles } = await supabase
          .from("user_roles")
          .select("user_id")
          .eq("role", "student")
          .in("group_id", groupIds)
          .is("revoked_at", null);
        
        const studentIds = Array.from(new Set(studentRoles?.map(r => r.user_id) || []));
        if (studentIds.length > 0) {
          const { data: sp } = await supabase
            .from("profiles")
            .select("*")
            .in("user_id", studentIds)
            .is("deleted_at", null);
          students = (sp || []).map(p => ({ ...p, id: p.user_id }));
        }
      }

      return {
        depts: depts ?? [],
        groups: groups ?? [],
        teachers,
        students
      };
    }
  });

  const facIds = faculties.map((f: any) => f.id);
  const { data: globalStats = {} } = useQuery({
    queryKey: ["rector-fac-stats-overview", facIds],
    enabled: facIds.length > 0,
    queryFn: async () => {
      const results: Record<string, any> = {};
      await Promise.all(facIds.map(async (id: string) => {
        const [{ count: d }, { count: g }] = await Promise.all([
          supabase.from("departments").select("id", { count: "exact", head: true }).eq("faculty_id", id).is("deleted_at", null),
          supabase.from("groups").select("id", { count: "exact", head: true }).eq("faculty_id", id).is("deleted_at", null)
        ]);
        results[id] = { depts: d ?? 0, groups: g ?? 0 };
      }));
      return results;
    }
  });

  const filteredFaculties = faculties.filter((f: any) => 
    f.name_tg.toLowerCase().includes(search.toLowerCase()) || 
    (f.code ?? "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="premium-page animate-in fade-in duration-500">
      {dialog}
      <div className="max-w-[1440px] mx-auto space-y-10 px-6 pb-24">

        {/* ── Executive Header ─────────────────────────────────────────── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
           <div className="space-y-3">
              <div className="flex items-center gap-3">
                 <div className="h-1.5 w-12 bg-indigo-600 rounded-full" />
                 <span className="text-[10px] font-black text-indigo-600 uppercase tracking-[0.4em]">Institutional Infrastructure</span>
              </div>
              <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">Таҳлили Факултетҳо</h1>
              <p className="text-sm font-bold text-slate-400 max-w-xl">
                 Назорати стратегии сохторҳои академӣ, кафедраҳо ва контингенти донишҷӯён дар сатҳи донишгоҳ.
              </p>
           </div>

           <div className="flex items-center gap-4 bg-white/50 backdrop-blur-xl p-2 rounded-3xl border border-white shadow-xl shadow-slate-200/20">
              <div className="relative group">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-indigo-600 transition-colors" />
                <Input
                  placeholder="Ҷустуҷӯи факултет..."
                  className="h-12 pl-12 w-[300px] rounded-2xl bg-white border-none shadow-none font-bold text-xs focus:ring-2 focus:ring-indigo-500/10"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
           </div>
        </div>

        {/* ── Iconic Grid ─────────────────────────────────────────── */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-60 rounded-[3rem]" />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {filteredFaculties.map((f: any) => (
              <div 
                key={f.id} 
                onClick={() => setSelectedFacId(f.id)}
                className="group relative h-64 rounded-[3rem] bg-white border border-slate-100 shadow-2xl shadow-slate-200/20 hover:border-indigo-500/20 hover:shadow-indigo-500/5 transition-all duration-500 cursor-pointer overflow-hidden p-8"
              >
                <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-50 rounded-full blur-3xl opacity-0 group-hover:opacity-100 transition-all duration-700 -mr-10 -mt-10" />
                
                <div className="relative z-10 flex flex-col h-full">
                  <div className="flex items-center justify-between mb-6">
                    <div className="w-14 h-14 rounded-2xl bg-slate-50 text-indigo-600 flex items-center justify-center border border-slate-100 group-hover:bg-indigo-600 group-hover:text-white transition-all duration-500 shadow-sm">
                      <Building2 className="h-7 w-7" />
                    </div>
                    <SmartBadge variant="neutral" className="text-[8px] font-black tracking-widest px-3 py-1 uppercase">{f.code}</SmartBadge>
                  </div>

                  <div className="flex-1">
                    <h3 className="text-lg font-black text-slate-800 leading-tight group-hover:text-indigo-600 transition-colors line-clamp-2">{f.name_tg}</h3>
                  </div>

                  <div className="flex items-center justify-between pt-6 border-t border-slate-50">
                     <div className="flex items-center gap-6">
                        <div className="flex flex-col">
                           <span className="text-[9px] font-black text-slate-300 uppercase">Кафедраҳо</span>
                           <span className="text-sm font-black text-slate-700">{globalStats[f.id]?.depts || 0}</span>
                        </div>
                        <div className="flex flex-col">
                           <span className="text-[9px] font-black text-slate-300 uppercase">Гурӯҳҳо</span>
                           <span className="text-sm font-black text-slate-700">{globalStats[f.id]?.groups || 0}</span>
                        </div>
                     </div>
                     <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-300 group-hover:text-indigo-600 group-hover:bg-indigo-50 transition-all">
                        <ArrowUpRight className="h-5 w-5" />
                     </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── RECTOR INTEL HUB (Master-Detail Dialog) ───────────────── */}
      <Dialog open={!!selectedFacId} onOpenChange={(o) => !o && setSelectedFacId(null)}>
        <DialogContent className="max-w-[1200px] w-[95vw] h-[85vh] p-0 overflow-hidden rounded-[3rem] border-none shadow-2xl outline-none">
          {selectedFac && (
            <div className="flex flex-col h-full bg-white">
              
              {/* Profile Header */}
              <div className="p-12 pb-6 border-b border-slate-50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-8">
                    <div className="w-20 h-20 rounded-[2.5rem] bg-indigo-600 text-white flex items-center justify-center shadow-2xl shadow-indigo-600/20 shrink-0 transform -rotate-3 border-4 border-white">
                      <Building2 className="h-10 w-10" />
                    </div>
                    <div>
                      <div className="flex items-center gap-4 mb-2">
                         <h2 className="text-2xl font-black text-slate-900 tracking-tight">{selectedFac.name_tg}</h2>
                         <SmartBadge variant="indigo" className="text-[9px] font-black px-3 py-1 uppercase">{selectedFac.code}</SmartBadge>
                      </div>
                      <p className="text-sm font-medium text-slate-400 max-w-2xl">{selectedFac.description || "Маълумоти иловагии факултет дар система мавҷуд нест."}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                     <Button variant="outline" className="h-12 px-6 rounded-2xl font-black text-[10px] uppercase tracking-widest gap-2">
                        <Download className="h-4 w-4" /> ГУЗОРИШ
                     </Button>
                  </div>
                </div>

                <Tabs defaultValue="overview" className="mt-12">
                  <TabsList className="h-14 bg-slate-50 p-1.5 rounded-2xl border border-slate-100 gap-1">
                    {[
                      { id: "overview", label: "Омор", icon: Activity },
                      { id: "depts", label: "Кафедраҳо", icon: BookOpen },
                      { id: "groups", label: "Гурӯҳҳо", icon: Layers },
                      { id: "staff", label: "Омӯзгорон", icon: Users2 },
                      { id: "students", label: "Донишҷӯён", icon: GraduationCap },
                    ].map(t => (
                      <TabsTrigger key={t.id} value={t.id} className="h-11 px-8 rounded-xl data-[state=active]:bg-white data-[state=active]:text-indigo-600 data-[state=active]:shadow-sm font-black text-[9px] uppercase tracking-widest gap-2.5 transition-all">
                        <t.icon className="h-4 w-4" /> {t.label}
                      </TabsTrigger>
                    ))}
                  </TabsList>

                  <div className="mt-10 h-[45vh] overflow-auto no-scrollbar pb-10">
                    
                    {/* Overview */}
                    <TabsContent value="overview" className="m-0 space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
                       <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                          {[
                            { label: "Кафедраҳо", value: facDetails?.depts.length, icon: BookOpen, tone: "indigo", desc: "Шӯъбаҳои академӣ" },
                            { label: "Гурӯҳҳо", value: facDetails?.groups.length, icon: Layers, tone: "amber", desc: "Гурӯҳҳои таълимӣ" },
                            { label: "Омӯзгорон", value: facDetails?.teachers.length, icon: Users2, tone: "violet", desc: "Ҳайати илмӣ" },
                            { label: "Донишҷӯён", value: facDetails?.students.length, icon: GraduationCap, tone: "emerald", desc: "Контингент" },
                          ].map((s, i) => (
                            <div key={i} className="p-8 rounded-[2.5rem] bg-white border border-slate-100 shadow-sm flex items-center gap-6 hover:border-indigo-500/20 hover:shadow-xl transition-all cursor-default">
                               <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-xl", 
                                 s.tone === "indigo" ? "bg-indigo-600 shadow-indigo-600/20" : 
                                 s.tone === "amber" ? "bg-amber-500 shadow-amber-500/20" : 
                                 s.tone === "violet" ? "bg-violet-500 shadow-violet-500/20" : "bg-emerald-500 shadow-emerald-500/20")}>
                                  <s.icon className="h-7 w-7" />
                               </div>
                               <div>
                                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">{s.label}</p>
                                  <p className="text-3xl font-black text-slate-900 leading-none mt-1.5">{detailsLoading ? "..." : s.value}</p>
                               </div>
                            </div>
                          ))}
                       </div>
                    </TabsContent>

                    {/* Departments */}
                    <TabsContent value="depts" className="m-0 animate-in fade-in slide-in-from-right-2 duration-500">
                       <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                          {facDetails?.depts.map(d => (
                            <div key={d.id} onClick={() => navigate(`/rector/departments?id=${d.id}`)} className="p-6 rounded-[2rem] bg-white border border-slate-100 hover:border-indigo-500/20 hover:shadow-2xl transition-all cursor-pointer group/d flex items-center gap-5">
                               <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-black group-hover/d:bg-indigo-600 group-hover/d:text-white transition-all">
                                  <BookOpen className="h-6 w-6" />
                               </div>
                               <div className="min-w-0 flex-1">
                                  <h4 className="text-xs font-black text-slate-800 truncate leading-tight uppercase tracking-tight">{d.name_tg}</h4>
                                  <p className="text-[9px] font-black text-slate-400 uppercase mt-1.5 tracking-widest">{d.code}</p>
                               </div>
                               <ArrowUpRight className="h-4 w-4 text-slate-200 group-hover/d:text-indigo-600" />
                            </div>
                          ))}
                       </div>
                    </TabsContent>

                    {/* Groups */}
                    <TabsContent value="groups" className="m-0 animate-in fade-in slide-in-from-right-2 duration-500">
                       <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                          {facDetails?.groups.map(g => (
                            <div key={g.id} onClick={() => navigate(`/rector/groups?id=${g.id}`)} className="p-6 rounded-[2rem] bg-white border border-slate-100 hover:border-amber-500/20 transition-all cursor-pointer group/g space-y-4">
                               <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-black text-lg group-hover/g:bg-amber-500 group-hover/g:text-white transition-all shadow-sm">
                                 {g.course}
                               </div>
                               <div>
                                  <h4 className="text-xs font-black text-slate-900 truncate uppercase">{g.name}</h4>
                                  <p className="text-[9px] font-black text-slate-400 uppercase mt-1">Курси {g.course}</p>
                               </div>
                            </div>
                          ))}
                       </div>
                    </TabsContent>

                    {/* Teachers */}
                    <TabsContent value="staff" className="m-0 animate-in fade-in slide-in-from-right-2 duration-500">
                       <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          {facDetails?.teachers.map(t => (
                            <div key={t.id} onClick={() => navigate(`/rector/staff/${t.id}`)} className="p-5 rounded-[2rem] bg-white border border-slate-100 flex items-center gap-6 hover:border-indigo-500/20 hover:shadow-xl transition-all cursor-pointer group/t">
                               <Avatar className="h-14 w-14 rounded-2xl border-2 border-white shadow-xl ring-1 ring-slate-100 transform group-hover:scale-110 transition-transform">
                                  <AvatarFallback className="bg-indigo-50 text-indigo-600 font-black text-xs">{initials(t.last_name, t.first_name)}</AvatarFallback>
                               </Avatar>
                               <div className="min-w-0 flex-1">
                                  <h4 className="text-sm font-black text-slate-900 truncate group-hover:text-indigo-600 transition-colors">{t.last_name} {t.first_name}</h4>
                                  <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-widest">{t.email}</p>
                                </div>
                               <ArrowUpRight className="h-5 w-5 text-slate-200 group-hover/t:text-indigo-600" />
                            </div>
                          ))}
                       </div>
                    </TabsContent>

                    {/* Students */}
                    <TabsContent value="students" className="m-0 animate-in fade-in slide-in-from-right-2 duration-500">
                       <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                          {facDetails?.students.map(s => (
                            <div key={s.id} onClick={() => navigate(`/rector/students/${s.id}`)} className="p-4 rounded-[1.8rem] bg-white border border-slate-100 flex flex-col items-center text-center gap-4 cursor-pointer hover:border-emerald-500/30 transition-all group/s">
                               <Avatar className="h-16 w-16 rounded-[1.5rem] shadow-xl border-2 border-white transform group-hover:rotate-6 transition-all">
                                  <AvatarFallback className="bg-emerald-50 text-emerald-600 font-black text-[10px]">{initials(s.last_name, s.first_name)}</AvatarFallback>
                               </Avatar>
                               <div className="min-w-0 flex-1">
                                  <p className="text-[11px] font-black text-slate-800 leading-tight uppercase">{s.last_name} {s.first_name}</p>
                                  <p className="text-[9px] font-bold text-slate-400 mt-1 uppercase">ID: {s.student_id_number || "N/A"}</p>
                                </div>
                            </div>
                          ))}
                       </div>
                    </TabsContent>

                  </div>
                </Tabs>
              </div>

              {/* Footer */}
              <div className="p-10 border-t border-slate-50 bg-slate-50/50 flex items-center justify-between shrink-0">
                 <div className="flex items-center gap-3">
                    <div className="p-2 bg-emerald-500 text-white rounded-lg">
                       <ShieldCheck className="h-4 w-4" />
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-900">Rector Verified Access</span>
                 </div>
                 <Button variant="outline" onClick={() => setSelectedFacId(null)} className="h-12 px-12 rounded-2xl font-black text-[10px] uppercase tracking-widest bg-white border-none shadow-sm hover:bg-slate-100 transition-colors">
                    ПӮШИДАН
                 </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

    </div>
  );
}
