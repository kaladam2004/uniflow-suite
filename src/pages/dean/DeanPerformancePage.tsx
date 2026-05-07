import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { 
  TrendingUp, Users, Award, 
  Target, Search, Filter, 
  Download, ChevronRight,
  GraduationCap, BarChart3,
  ArrowUpRight, Info, AlertTriangle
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SmartCard title="GPA-и миёна" number={stats.avgGpa.toFixed(1)} tone="blue" icon={Target} />
        <SmartCard title="Муваффақият" number={`${stats.avgPassRate.toFixed(0)}%`} tone="emerald" icon={BarChart3} />
        <SmartCard title="Беҳтарин гурӯҳ" number={stats.topGroup} tone="violet" icon={Award} />
        <SmartCard title="Дар хатар" number={stats.atRisk.toString()} tone="rose" icon={AlertTriangle} />
      </div>

      {/* ── Filters ───────────────────────────────────────── */}
      <div className="flex flex-col lg:flex-row items-center gap-4">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input 
            placeholder="Ҷустуҷӯ бо номи гурӯҳ..."
            className="h-12 pl-11 bg-white border-slate-200 rounded-xl font-bold"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        
        <Select value={courseFilter} onValueChange={setCourseFilter}>
          <SelectTrigger className="h-12 w-full lg:w-48 bg-white border-slate-200 rounded-xl font-bold text-xs">
            <SelectValue placeholder="Интихоби курс" />
          </SelectTrigger>
          <SelectContent className="rounded-xl">
            <SelectItem value="all" className="font-bold">Ҳама курсҳо</SelectItem>
            {[1,2,3,4,5].map(c => <SelectItem key={c} value={c.toString()}>{c}-ум курс</SelectItem>)}
          </SelectContent>
        </Select>

        <Button onClick={() => fetchPerformance()} variant="outline" size="icon" className="h-12 w-12 rounded-xl bg-white shrink-0 border-slate-200 hover:bg-slate-50">
          <RefreshCw className={cn("h-4 w-4 text-slate-500", loading && "animate-spin")} />
        </Button>
      </div>

      {/* ── Performance Table ──────────────────────────────── */}
      <SmartCard 
        title="Нишондиҳандаҳои академӣ аз рӯи гурӯҳҳо" 
        number="01" 
        tone="violet" 
        icon={TrendingUp}
      >
        <SmartTable
          rows={filteredRows}
          rowKey={(r) => r.id}
          emptyMessage={loading ? "Боргузорӣ..." : "Маълумот ёфт нашуд"}
          columns={[
            { 
              key: "name", 
              header: "Гурӯҳ", 
              render: (r) => (
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center text-slate-400">
                    <Users className="h-4 w-4" />
                  </div>
                  <span className="font-bold text-slate-800">{r.name}</span>
                </div>
              ) 
            },
            { 
              key: "course", 
              header: "Курс", 
              width: "80px",
              render: (r) => <span className="font-bold text-slate-500">{r.course}</span> 
            },
            { 
              key: "gpa", 
              header: "GPA-и миёна", 
              width: "120px",
              render: (r) => (
                <div className={cn(
                  "inline-flex items-center px-3 py-1 rounded-lg font-black text-xs",
                  r.avgGpa == null ? "bg-slate-100 text-slate-400" :
                  r.avgGpa >= 76 ? "bg-emerald-50 text-emerald-600" : 
                  r.avgGpa >= 50 ? "bg-blue-50 text-blue-600" : "bg-rose-50 text-rose-600"
                )}>
                  {r.avgGpa?.toFixed(1) || "—"}
                </div>
              ) 
            },
            { 
              key: "pass", 
              header: "Муваффақият", 
              width: "180px",
              render: (r) => (
                <div className="space-y-1.5 py-1">
                  <div className="flex justify-between text-[10px] font-bold">
                    <span className="text-slate-500">{r.passRate?.toFixed(0) || 0}%</span>
                    <span className="text-slate-400">{r.withGrades}/{r.totalStudents}</span>
                  </div>
                  <Progress value={r.passRate || 0} className="h-1" />
                </div>
              ) 
            },
            {
              key: "actions",
              header: "",
              width: "50px",
              render: (r) => (
                <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-primary">
                  <ChevronRight className="h-4 w-4" />
                </Button>
              )
            }
          ]}
        />
      </SmartCard>
    </div>
  );
}

import { RefreshCw } from "lucide-react";
