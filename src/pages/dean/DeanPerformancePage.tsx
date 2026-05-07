import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { 
  TrendingUp, Users, Award, 
  Target, Search, Filter, 
  Download, ChevronRight,
  GraduationCap, BarChart3,
  ArrowUpRight, Info, AlertTriangle, RefreshCw
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartBadge, SmartCard, SmartTable } from "@/components/smart";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { toast } from "sonner";

interface GroupPerformance {
  id: string;
  name: string;
  course: number;
  totalStudents: number;
  withGrades: number;
  avgGpa: number | null;
  passRate: number | null;
}

export default function DeanPerformancePage() {
  const { roles } = useAuth();
  const deanRole = roles.find((r) => r.role === "dean" || r.role === "vice_dean");
  const facultyId = deanRole?.faculty_id;
  
  const [rows, setRows] = useState<GroupPerformance[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");

  const fetchPerformance = async () => {
    if (!facultyId) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      // 1. Fetch groups
      const { data: groups, error: groupsError } = await supabase
        .from("groups")
        .select("id, name, course")
        .eq("faculty_id", facultyId)
        .is("deleted_at", null)
        .order("course")
        .order("name");

      if (groupsError) throw groupsError;

      if (!groups || groups.length === 0) {
        setRows([]);
        return;
      }

      // 2. Fetch all students for these groups
      const gIds = groups.map(g => g.id);
      const { data: allStudents, error: studentsError } = await supabase
        .from("students")
        .select("id, group_id")
        .in("group_id", gIds);

      if (studentsError) throw studentsError;

      // 3. Fetch all final results for these students
      const sIds = allStudents?.map(s => s.id) || [];
      let allResults: any[] = [];
      
      if (sIds.length > 0) {
        // Fetch in batches if there are many students
        const { data: results, error: resultsError } = await supabase
          .from("final_results")
          .select("student_id, final_score")
          .in("student_id", sIds);
        
        if (!resultsError) {
          allResults = results || [];
        }
      }

      // 4. Enrich group data
      const enriched: GroupPerformance[] = groups.map(g => {
        const groupStudents = allStudents?.filter(s => s.group_id === g.id) || [];
        const studentIds = groupStudents.map(s => s.id);
        const groupResults = allResults.filter(r => studentIds.includes(r.student_id) && r.final_score != null);
        
        let avgGpa: number | null = null;
        let passRate: number | null = null;

        if (groupResults.length > 0) {
          avgGpa = groupResults.reduce((acc, r) => acc + Number(r.final_score), 0) / groupResults.length;
          const passed = groupResults.filter(r => Number(r.final_score) >= 50).length;
          passRate = (passed / groupResults.length) * 100;
        }

        return {
          id: g.id,
          name: g.name,
          course: g.course,
          totalStudents: studentIds.length,
          withGrades: groupResults.length,
          avgGpa,
          passRate
        };
      });

      setRows(enriched);
    } catch (error: any) {
      console.error("Performance fetch error:", error);
      toast.error("Хатогӣ ҳангоми боргузории натиҷаҳо");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (facultyId) {
      void fetchPerformance();
    }
  }, [facultyId]);

  const filteredRows = useMemo(() => {
    return rows.filter(r => {
      const matchesSearch = r.name.toLowerCase().includes(search.toLowerCase());
      const matchesCourse = courseFilter === "all" || r.course.toString() === courseFilter;
      return matchesSearch && matchesCourse;
    });
  }, [rows, search, courseFilter]);

  const stats = useMemo(() => {
    const validRows = rows.filter(r => r.avgGpa !== null);
    if (!validRows.length) return { avgGpa: 0, avgPassRate: 0, topGroup: "—", atRisk: 0, gradedPercentage: 0 };

    const avgGpa = validRows.reduce((acc, r) => acc + (r.avgGpa || 0), 0) / validRows.length;
    const avgPassRate = validRows.reduce((acc, r) => acc + (r.passRate || 0), 0) / validRows.length;
    const topGroup = [...validRows].sort((a, b) => (b.avgGpa || 0) - (a.avgGpa || 0))[0]?.name;
    const atRisk = validRows.filter(r => (r.passRate || 0) < 60).length;
    
    const totalStudents = rows.reduce((acc, r) => acc + r.totalStudents, 0);
    const gradedStudents = rows.reduce((acc, r) => acc + r.withGrades, 0);
    const gradedPercentage = totalStudents > 0 ? (gradedStudents / totalStudents) * 100 : 0;

    return { avgGpa, avgPassRate, topGroup, atRisk, gradedPercentage };
  }, [rows]);

  return (
    <div className="space-y-6 animate-in fade-in duration-700">
      
      {/* ── Stats Overview ────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <SmartCard title="GPA-и миёна" number={stats.avgGpa.toFixed(1)} tone="blue" icon={Target} className="premium-shadow border-none bg-white/60 backdrop-blur-md" />
        <SmartCard title="Муваффақият" number={`${stats.avgPassRate.toFixed(0)}%`} tone="emerald" icon={BarChart3} className="premium-shadow border-none bg-white/60 backdrop-blur-md" />
        <SmartCard title="Беҳтарин гурӯҳ" number={stats.topGroup} tone="violet" icon={Award} className="premium-shadow border-none bg-white/60 backdrop-blur-md" />
        <SmartCard title="Дар хатар" number={stats.atRisk.toString()} tone="rose" icon={AlertTriangle} className="premium-shadow border-none bg-white/60 backdrop-blur-md" />
      </div>

      {/* ── Filters ───────────────────────────────────────── */}
      <div className="flex flex-col lg:flex-row items-center gap-4 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input 
            placeholder="Ҷустуҷӯ бо номи гурӯҳ..."
            className="h-12 pl-11 bg-white/60 border-none rounded-xl font-bold focus-visible:ring-1 focus-visible:ring-primary/20"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        
        <Select value={courseFilter} onValueChange={setCourseFilter}>
          <SelectTrigger className="h-12 w-full lg:w-48 bg-white/60 border-none rounded-xl font-bold text-xs">
            <SelectValue placeholder="Интихоби курс" />
          </SelectTrigger>
          <SelectContent className="rounded-xl border-none shadow-2xl">
            <SelectItem value="all" className="font-bold">Ҳама курсҳо</SelectItem>
            {[1,2,3,4,5].map(c => <SelectItem key={c} value={c.toString()} className="font-bold">{c}-ум курс</SelectItem>)}
          </SelectContent>
        </Select>

        <Button onClick={() => fetchPerformance()} variant="ghost" size="icon" className="h-12 w-12 rounded-xl bg-white/60 hover:bg-white text-slate-500 shrink-0">
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
        </Button>
      </div>

      {/* ── Performance Table ──────────────────────────────── */}
      <SmartCard 
        title="Нишондиҳандаҳои академӣ аз рӯи гурӯҳҳо" 
        number="01" 
        tone="violet" 
        icon={TrendingUp}
        className="premium-shadow border-none overflow-hidden"
      >
        <div className="p-2">
          <SmartTable
            rows={filteredRows}
            rowKey={(r) => r.id}
            emptyMessage={loading ? "Дар ҳоли боргузорӣ..." : "Маълумот ёфт нашуд"}
            columns={[
              { 
                key: "name", 
                header: "Гурӯҳ", 
                render: (r) => (
                  <div className="flex items-center gap-4 py-1">
                    <div className="w-10 h-10 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600 shadow-inner">
                      <Users className="h-5 w-5" />
                    </div>
                    <div className="flex flex-col">
                      <span className="font-black text-slate-800 text-sm tracking-tight">{r.name}</span>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{r.course}-ум курс</span>
                    </div>
                  </div>
                ) 
              },
              { 
                key: "students", 
                header: "Донишҷӯён", 
                width: "120px",
                render: (r) => (
                  <div className="flex flex-col">
                    <span className="text-xs font-black text-slate-700">{r.totalStudents} нафар</span>
                    <span className="text-[9px] font-bold text-slate-400 uppercase">Ҷамъият</span>
                  </div>
                ) 
              },
              { 
                key: "gpa", 
                header: "GPA-и миёна", 
                width: "140px",
                render: (r) => (
                  <div className={cn(
                    "inline-flex items-center px-4 py-1.5 rounded-xl font-black text-xs tabular-nums",
                    r.avgGpa == null ? "bg-slate-100 text-slate-400" :
                    r.avgGpa >= 76 ? "bg-emerald-50 text-emerald-600 shadow-sm" : 
                    r.avgGpa >= 50 ? "bg-blue-50 text-blue-600 shadow-sm" : "bg-rose-50 text-rose-600 shadow-sm"
                  )}>
                    {r.avgGpa?.toFixed(1) || "—"}
                  </div>
                ) 
              },
              { 
                key: "pass", 
                header: "Муваффақият", 
                width: "200px",
                render: (r) => (
                  <div className="space-y-2 py-2">
                    <div className="flex justify-between text-[10px] font-black uppercase tracking-widest">
                      <span className="text-slate-600">{r.passRate?.toFixed(0) || 0}%</span>
                      <span className="text-slate-400">{r.withGrades}/{r.totalStudents} баҳо</span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${r.passRate || 0}%` }}
                        className={cn(
                          "h-full rounded-full transition-all duration-1000",
                          (r.passRate || 0) >= 80 ? "bg-emerald-500" :
                          (r.passRate || 0) >= 50 ? "bg-blue-500" : "bg-rose-500"
                        )}
                      />
                    </div>
                  </div>
                ) 
              },
              {
                key: "actions",
                header: "",
                width: "60px",
                render: (r) => (
                  <Button variant="ghost" size="icon" className="h-10 w-10 text-slate-300 hover:text-primary hover:bg-primary/5 rounded-xl transition-all">
                    <ChevronRight className="h-5 w-5" />
                  </Button>
                )
              }
            ]}
          />
        </div>
      </SmartCard>
    </div>
  );
}
