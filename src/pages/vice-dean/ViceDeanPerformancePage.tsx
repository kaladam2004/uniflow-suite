import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { 
  TrendingUp, Users, Award, 
  Target, Search, RefreshCw, 
  Activity, Star, BarChart3, 
  BookOpen, ChevronRight,
  ArrowUpRight, ArrowDownRight,
  Sparkles
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as ChartTooltip, 
  ResponsiveContainer,
  Cell
} from "recharts";
import { useNavigate, useLocation } from "react-router-dom";
import { Badge } from "@/components/ui/badge";

// Local Stat Card to ensure maximum stability
const LocalStatCard = ({ label, value, icon: Icon, tone }: any) => (
  <div className="bg-white border border-slate-100 shadow-sm rounded-[24px] p-6 flex items-start justify-between">
    <div className="space-y-2">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</p>
      <h3 className="text-2xl font-black text-slate-900 tracking-tight">{value}</h3>
    </div>
    <div className={cn(
      "p-3 rounded-2xl shadow-inner",
      tone === "indigo" ? "bg-indigo-50 text-indigo-600" :
      tone === "success" ? "bg-emerald-50 text-emerald-600" :
      "bg-amber-50 text-amber-600"
    )}>
      <Icon className="h-5 w-5" />
    </div>
  </div>
);

interface GroupPerformance {
  id: string;
  name: string;
  course: number;
  totalStudents: number;
  avgGpa: number | null;
  passRate: number | null;
}

export default function ViceDeanPerformancePage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const base = pathname.split("/")[1];
  const { roles } = useAuth();
  const deanRole = roles.find((r) => r.role === "vice_dean" || r.role === "dean");
  const facultyId = deanRole?.faculty_id;

  const [rows, setRows] = useState<GroupPerformance[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");
  const [semesters, setSemesters] = useState<{ id: string; label: string }[]>([]);
  const [semesterId, setSemesterId] = useState<string>("all");
  const [facultyName, setFacultyName] = useState<string>("");

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { data: sems } = await supabase
          .from("semesters")
          .select("id, type, academic_year:academic_years(name)")
          .order("created_at", { ascending: false })
          .limit(6);
        if (mounted && sems) {
          setSemesters(sems.map((s: any) => ({
            id: s.id,
            label: `${s.academic_year?.name || ""} • ${s.type}`,
          })));
        }

        if (mounted && facultyId) {
          const { data: fac } = await supabase.from("faculties").select("name_tg").eq("id", facultyId).single();
          if (fac) setFacultyName(fac.name_tg);
        }
      } catch (e) {
        console.error(e);
      }
    })();
    return () => { mounted = false; };
  }, [facultyId]);

  const fetchPerformance = async () => {
    if (!facultyId) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const [groupsRes, studentsRes] = await Promise.all([
        supabase.from("groups").select("id, name, course").eq("faculty_id", facultyId).is("deleted_at", null).order("course").order("name"),
        supabase.from("students").select("id, group_id").eq("faculty_id", facultyId).is("deleted_at", null)
      ]);

      if (groupsRes.error) throw groupsRes.error;
      const allStudents = studentsRes.data || [];
      const studentIds = allStudents.map(s => s.id);

      if (studentIds.length === 0) {
        setRows((groupsRes.data || []).map(g => ({ id: g.id, name: g.name, course: g.course, totalStudents: 0, avgGpa: null, passRate: null })));
        return;
      }

      let resultsQuery = supabase.from("final_results").select("student_id, final_score").in("student_id", studentIds);
      if (semesterId !== "all") resultsQuery = resultsQuery.eq("semester_id", semesterId);
      
      const { data: resultsData, error: resultsError } = await resultsQuery;
      if (resultsError) throw resultsError;

      const resultsByStudent = new Map<string, any[]>();
      (resultsData || []).forEach(r => {
        if (!resultsByStudent.has(r.student_id)) resultsByStudent.set(r.student_id, []);
        resultsByStudent.get(r.student_id)!.push(r);
      });

      const studentsByGroup = new Map<string, string[]>();
      allStudents.forEach(s => {
        if (!studentsByGroup.has(s.group_id)) studentsByGroup.set(s.group_id, []);
        studentsByGroup.get(s.group_id)!.push(s.id);
      });

      const enriched: GroupPerformance[] = (groupsRes.data || []).map(g => {
        const gStudentIds = studentsByGroup.get(g.id) || [];
        const gResults: any[] = [];
        gStudentIds.forEach(sid => {
          const res = resultsByStudent.get(sid);
          if (res) gResults.push(...res);
        });

        const validResults = gResults.filter(r => r.final_score != null);
        let avgGpa: number | null = null;
        let passRate: number | null = null;

        if (validResults.length > 0) {
          avgGpa = validResults.reduce((acc, r) => acc + Number(r.final_score), 0) / validResults.length;
          const passedCount = validResults.filter(r => Number(r.final_score) >= 50).length;
          passRate = (passedCount / validResults.length) * 100;
        }

        return { id: g.id, name: g.name, course: g.course, totalStudents: gStudentIds.length, avgGpa, passRate };
      });

      setRows(enriched);
    } catch (error) {
      toast.error("Хатогӣ ҳангоми боргузорӣ");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchPerformance();
  }, [facultyId, semesterId]);

  const filteredRows = useMemo(() => {
    return rows.filter(r => {
      const matchesSearch = r.name.toLowerCase().includes(search.toLowerCase());
      const matchesCourse = courseFilter === "all" || r.course.toString() === courseFilter;
      return matchesSearch && matchesCourse;
    });
  }, [rows, search, courseFilter]);

  const stats = useMemo(() => {
    const validRows = rows.filter(r => r.avgGpa !== null);
    if (!validRows.length) return { avgGpa: 0, avgPassRate: 0, topGroup: "—" };
    const avgGpa = validRows.reduce((acc, r) => acc + (r.avgGpa || 0), 0) / validRows.length;
    const avgPassRate = validRows.reduce((acc, r) => acc + (r.passRate || 0), 0) / validRows.length;
    const topGroup = [...validRows].sort((a, b) => (b.avgGpa || 0) - (a.avgGpa || 0))[0]?.name;
    return { avgGpa, avgPassRate, topGroup };
  }, [rows]);

  if (!facultyId) return null;

  return (
    <div className="space-y-8 pb-20 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-indigo-500">
             <div className="w-10 h-px bg-indigo-500" /> Academic Intelligence Hub
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight leading-none">Натиҷаҳои таҳсил</h1>
          <p className="text-slate-500 text-sm md:text-base font-medium max-w-2xl">
             Факултети <span className="text-slate-900 font-bold underline decoration-indigo-500/30 underline-offset-4">{facultyName || "..."}</span>. Таҳлили маҷмӯии нишондиҳандаҳо.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-white/50 backdrop-blur-md p-1.5 rounded-2xl border border-white shadow-sm">
          <Select value={semesterId} onValueChange={setSemesterId}>
            <SelectTrigger className="h-10 w-56 bg-white/80 border-none rounded-xl text-[10px] font-bold uppercase tracking-wider">
               <SelectValue placeholder="Семестр" />
            </SelectTrigger>
            <SelectContent className="rounded-xl border-none shadow-2xl">
               <SelectItem value="all" className="font-bold">Ҳамаи семестрҳо</SelectItem>
               {semesters.map((s) => <SelectItem key={s.id} value={s.id} className="font-medium">{s.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="ghost" size="icon" onClick={() => fetchPerformance()} className="h-10 w-10 rounded-xl hover:bg-white transition-all">
             <RefreshCw className={cn("h-4 w-4 text-slate-500", loading && "animate-spin")} />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <LocalStatCard label="Миёнаи GPA" value={stats.avgGpa.toFixed(1)} icon={Star} tone="indigo" />
        <LocalStatCard label="Муваффақият" value={`${stats.avgPassRate.toFixed(0)}%`} icon={Award} tone="success" />
        <LocalStatCard label="Беҳтарин гурӯҳ" value={stats.topGroup} icon={Sparkles} tone="amber" />
      </div>

      <div className="bg-white/70 backdrop-blur-xl border border-white shadow-xl rounded-[32px] p-8">
        <div className="flex items-center gap-3 mb-10">
           <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shadow-inner"><BarChart3 className="h-5 w-5" /></div>
           <div>
              <h3 className="font-bold text-slate-900 text-lg tracking-tight leading-none">Тақсимоти GPA</h3>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1.5">Group Rating Analysis</p>
           </div>
        </div>
        <div className="h-72 w-full">
          {loading ? <Skeleton className="h-full w-full rounded-2xl" /> : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows.filter(r => r.avgGpa !== null).slice(0, 10)}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }} />
                <ChartTooltip cursor={{ fill: '#f8fafc', radius: 8 }} contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', fontSize: '12px', fontWeight: 700 }} />
                <Bar dataKey="avgGpa" radius={[6, 6, 0, 0]} barSize={32}>
                  {rows.filter(r => r.avgGpa !== null).map((entry, index) => <Cell key={`cell-${index}`} fill={entry.avgGpa && entry.avgGpa >= 75 ? '#10b981' : '#6366f1'} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="bg-white/70 backdrop-blur-xl border border-white shadow-xl rounded-[32px] overflow-hidden">
        <div className="p-6 bg-white/40 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-6">
           <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-lg"><BookOpen className="h-5 w-5" /></div>
              <div>
                 <h3 className="text-base font-bold text-slate-900 tracking-tight leading-none">Ҷадвали натиҷаҳо</h3>
                 <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1.5">Detailed Group Performance</p>
              </div>
           </div>
           <div className="flex items-center gap-3">
              <div className="relative w-full md:w-64">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input placeholder="Ҷустуҷӯ..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10 h-10 bg-white border-slate-200 rounded-xl text-xs font-bold focus-visible:ring-1 focus-visible:ring-indigo-500/20" />
              </div>
              <Select value={courseFilter} onValueChange={setCourseFilter}>
                <SelectTrigger className="h-10 w-32 bg-white border-slate-200 rounded-xl text-[10px] font-bold uppercase tracking-wider">
                  <SelectValue placeholder="Курс" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl">
                  <SelectItem value="all" className="text-xs font-bold">Ҳама</SelectItem>
                  {[1,2,3,4,5].map(c => <SelectItem key={c} value={c.toString()} className="text-xs font-medium">{c}-курс</SelectItem>)}
                </SelectContent>
              </Select>
           </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50">
                <th className="p-5 text-[10px] font-bold uppercase tracking-widest text-slate-400">Гурӯҳ</th>
                <th className="p-5 text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Курс</th>
                <th className="p-5 text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Дон.</th>
                <th className="p-5 text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">GPA</th>
                <th className="p-5 text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Муваффақият</th>
                <th className="p-5 text-[10px] font-bold uppercase tracking-widest text-slate-400 text-right">Статус</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100/50">
              {loading ? Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}><td colSpan={6} className="p-6"><Skeleton className="h-8 w-full rounded-xl" /></td></tr>
              )) : filteredRows.map((g) => (
                <tr key={g.id} className="group hover:bg-white/80 transition-all cursor-pointer" onClick={() => navigate(`/${base}/groups/${g.id}`)}>
                  <td className="p-5"><div className="flex items-center gap-4"><div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-xs shadow-sm border border-white">{g.name[0]}</div><span className="font-bold text-slate-700 text-[15px] tracking-tight group-hover:text-indigo-600 transition-colors">{g.name}</span></div></td>
                  <td className="p-5 text-center font-bold text-slate-500 text-sm">{g.course}</td>
                  <td className="p-5 text-center font-bold text-slate-500 text-sm">{g.totalStudents}</td>
                  <td className="p-5 text-center">{g.avgGpa ? <span className={cn("px-3 py-1 rounded-lg font-bold text-xs", g.avgGpa >= 70 ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600")}>{g.avgGpa.toFixed(1)}</span> : <span className="text-slate-300">—</span>}</td>
                  <td className="p-5 text-center font-bold text-indigo-600 text-sm">{g.passRate ? `${g.passRate.toFixed(0)}%` : <span className="text-slate-300">—</span>}</td>
                  <td className="p-5 text-right">
                    <div className="flex items-center justify-end gap-1">
                       {g.avgGpa && g.avgGpa >= 75 ? (
                         <div className="flex items-center gap-1 text-emerald-500 font-bold text-[9px] uppercase tracking-widest">Пешсаф <ArrowUpRight className="h-3 w-3" /></div>
                       ) : g.avgGpa ? (
                         <div className="flex items-center gap-1 text-rose-500 font-bold text-[9px] uppercase tracking-widest">Пастравӣ <ArrowDownRight className="h-3 w-3" /></div>
                       ) : <Badge variant="secondary" className="text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-md">БЕ БАҲО</Badge>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
