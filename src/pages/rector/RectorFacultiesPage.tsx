import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Building2, GraduationCap, Users, Search, Globe, ArrowUpRight, 
  ChevronRight, Activity, Layers, Maximize2, Filter, Download
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface FacultyRow {
  id: string;
  name: string;
  code: string | null;
  dean: string | null;
  departments: number;
  groups: number;
  students: number;
}

export default function RectorFacultiesPage() {
  const [search, setSearch] = useState("");

  const { data: faculties = [], isLoading: loadingFaculties } = useQuery({
    queryKey: ["rector-faculties-list-premium"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("faculties")
        .select("id, name_tg, code, dean_user_id")
        .is("deleted_at", null)
        .order("name_tg");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const { data: deans = [] } = useQuery({
    queryKey: ["rector-faculty-deans-premium"],
    enabled: faculties.length > 0,
    queryFn: async () => {
      const ids = faculties.map((f: any) => f.dean_user_id).filter(Boolean);
      if (!ids.length) return [];
      const { data, error } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name")
        .in("user_id", ids);
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const { data: allDepts = [] } = useQuery({
    queryKey: ["rector-faculties-depts-premium"],
    queryFn: async () => {
      const { data, error } = await supabase.from("departments").select("faculty_id").is("deleted_at", null);
      if (error) throw error;
      return (data ?? []) as { faculty_id: string }[];
    },
  });

  const { data: allGroups = [] } = useQuery({
    queryKey: ["rector-faculties-groups-premium"],
    queryFn: async () => {
      const { data, error } = await supabase.from("groups").select("faculty_id").is("deleted_at", null);
      if (error) throw error;
      return (data ?? []) as { faculty_id: string }[];
    },
  });

  const { data: allStudents = [] } = useQuery({
    queryKey: ["rector-faculties-students-premium"],
    queryFn: async () => {
      const { data, error } = await supabase.from("students").select("faculty_id").is("deleted_at", null);
      if (error) throw error;
      return (data ?? []) as { faculty_id: string }[];
    },
  });

  const rows: FacultyRow[] = useMemo(() => {
    return faculties.map((f: any) => {
      const dean = deans.find((d: any) => d.user_id === f.dean_user_id);
      return {
        id: f.id,
        name: f.name_tg ?? "—",
        code: f.code ?? null,
        dean: dean ? `${dean.first_name ?? ""} ${dean.last_name ?? ""}`.trim() || null : null,
        departments: allDepts.filter((d) => d.faculty_id === f.id).length,
        groups:      allGroups.filter((g) => g.faculty_id === f.id).length,
        students:    allStudents.filter((s) => s.faculty_id === f.id).length,
      };
    });
  }, [faculties, deans, allDepts, allGroups, allStudents]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.code ?? "").toLowerCase().includes(q) ||
        (r.dean ?? "").toLowerCase().includes(q)
    );
  }, [rows, search]);

  const totalStudents    = rows.reduce((a, r) => a + r.students, 0);
  const totalDepartments = rows.reduce((a, r) => a + r.departments, 0);
  const totalGroups      = rows.reduce((a, r) => a + r.groups, 0);

  return (
    <div className="premium-page animate-in fade-in duration-500">
      <div className="max-w-[1440px] mx-auto space-y-10 px-6 pb-20">

        {/* ── Sleek Header ─────────────────────────────────────────── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
           <div className="space-y-3">
              <div className="flex items-center gap-3">
                 <div className="h-1 w-10 bg-primary rounded-full" />
                 <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">Academic Infrastructure</span>
              </div>
              <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">Факултетҳо</h1>
              <div className="flex items-center gap-3 text-slate-400 font-bold text-lg">
                 <span className="px-3 py-1 bg-slate-100 rounded-lg text-slate-600 text-xs font-black uppercase tracking-widest">Global View</span>
                 <span className="truncate max-w-[400px]">Назари умумӣ ба тамоми сохтори донишгоҳ</span>
              </div>
           </div>

           <div className="flex items-center gap-3 bg-white/40 backdrop-blur-xl p-1.5 rounded-2xl border border-white shadow-sm">
             <div className="relative group">
               <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
               <Input
                 placeholder="Ҷустуҷӯи факултет..."
                 className="h-12 pl-10 w-[280px] rounded-xl bg-white border-none shadow-none font-bold text-xs focus:ring-2 focus:ring-primary/20 transition-all"
                 value={search}
                 onChange={(e) => setSearch(e.target.value)}
               />
             </div>
             <Button variant="outline" className="h-12 w-12 p-0 rounded-xl bg-white border-none shadow-sm">
                <Filter className="h-4 w-4 text-slate-400" />
             </Button>
           </div>
        </div>

        {/* ── Dynamic Metrics ──────────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
           {[
             { label: "ФАКУЛТЕТҲО", value: rows.length, icon: Building2, color: "rose", sub: "Global" },
             { label: "КАФЕДРАҲО", value: totalDepartments, icon: GraduationCap, color: "amber", sub: "Academic Units" },
             { label: "ГУРӮҲҲО", value: totalGroups, icon: Layers, color: "violet", sub: "Learning Groups" },
             { label: "ДОНИШҶӮЁН", value: totalStudents, icon: Users, color: "blue", sub: "Active Population" },
           ].map((s, i) => (
             <PremiumCard key={i} className="p-6 h-44 flex flex-col justify-between group hover:shadow-2xl transition-all border-none">
                <div className="flex justify-between items-start">
                   <div className={cn(
                      "w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg transition-transform group-hover:scale-110 duration-500",
                      s.color === "blue" ? "bg-blue-50 text-blue-600 shadow-blue-100" :
                      s.color === "violet" ? "bg-violet-50 text-violet-600 shadow-violet-100" :
                      s.color === "amber" ? "bg-amber-50 text-amber-600 shadow-amber-100" :
                      "bg-rose-50 text-rose-600 shadow-rose-100"
                   )}>
                      <s.icon className="h-6 w-6" />
                   </div>
                   <ArrowUpRight className="h-4 w-4 text-slate-200 group-hover:text-slate-400 transition-colors" />
                </div>
                <div>
                   <h3 className="text-3xl font-black text-slate-900 leading-none">
                      {loadingFaculties ? <Skeleton className="h-8 w-16" /> : s.value}
                   </h3>
                   <div className="mt-2 flex items-center justify-between">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{s.label}</span>
                      <span className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter">{s.sub}</span>
                   </div>
                </div>
             </PremiumCard>
           ))}
        </div>

        {/* ── Main Content Grid ────────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
           {loadingFaculties ? (
              Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-64 rounded-[2.5rem]" />)
           ) : filtered.length === 0 ? (
              <div className="col-span-full py-32 text-center space-y-4 text-slate-300">
                 <Building2 className="h-16 w-16 mx-auto opacity-10" />
                 <p className="font-black uppercase tracking-widest text-xs">Ягон факултет ёфт нашуд</p>
              </div>
           ) : (
              filtered.map((f) => (
                <div 
                  key={f.id} 
                  className="group relative h-64 rounded-[2.8rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 hover:border-primary/20 hover:shadow-2xl hover:shadow-primary/5 transition-all duration-500 cursor-pointer overflow-hidden"
                >
                  {/* Visual Side Accent */}
                  <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-slate-50 group-hover:bg-primary transition-all duration-700" />
                  
                  <div className="p-8 flex flex-col h-full relative z-10 pl-11">
                    <div className="flex items-center justify-between mb-6">
                      <div className="w-12 h-12 rounded-2xl bg-slate-50 text-primary flex items-center justify-center border border-slate-100 group-hover:bg-primary group-hover:text-white transition-all duration-500 shadow-sm transform group-hover:rotate-6">
                        <Globe className="h-6 w-6" />
                      </div>
                      <Badge variant="secondary" className="bg-slate-50 text-slate-400 font-black text-[9px] tracking-widest border-none px-3 py-1 uppercase">{f.code}</Badge>
                    </div>

                    <div className="flex-1 space-y-2">
                      <h3 className="text-lg font-black text-slate-800 leading-tight group-hover:text-primary transition-colors line-clamp-2">{f.name}</h3>
                      <p className="text-xs font-bold text-slate-400 flex items-center gap-2">
                         <Users className="h-3.5 w-3.5" /> {f.dean || "Декан таъин нашудааст"}
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-6 border-t border-slate-50">
                       <div className="space-y-1">
                          <p className="text-[9px] font-black text-slate-300 uppercase tracking-tighter">Deps</p>
                          <p className="text-sm font-black text-slate-700">{f.departments}</p>
                       </div>
                       <div className="space-y-1">
                          <p className="text-[9px] font-black text-slate-300 uppercase tracking-tighter">Groups</p>
                          <p className="text-sm font-black text-slate-700">{f.groups}</p>
                       </div>
                       <div className="space-y-1">
                          <p className="text-[9px] font-black text-slate-300 uppercase tracking-tighter">Students</p>
                          <p className="text-sm font-black text-primary">{f.students}</p>
                       </div>
                    </div>

                    <div className="absolute bottom-6 right-8 opacity-0 group-hover:opacity-100 group-hover:translate-x-2 transition-all duration-500">
                       <ChevronRight className="h-5 w-5 text-primary" />
                    </div>
                  </div>
                </div>
              ))
           )}
        </div>

        {/* ── Footer ───────────────────────────────────────────────── */}
        <div className="flex items-center justify-between py-10 border-t border-slate-100">
           <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center"><Activity className="h-5 w-5" /></div>
              <div>
                 <p className="text-xs font-black text-slate-900">University Infrastructure Hub</p>
                 <p className="text-[10px] font-bold text-slate-400">Total verified data across {rows.length} faculties</p>
              </div>
           </div>
           <div className="flex items-center gap-6">
              <div className="flex flex-col text-right">
                 <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Data Status</span>
                 <span className="text-xs font-black text-emerald-600 flex items-center gap-2 justify-end mt-1">VERIFIED</span>
              </div>
           </div>
        </div>

      </div>
    </div>
  );
}
