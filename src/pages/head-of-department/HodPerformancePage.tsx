import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartStatCard, SmartEmptyState } from "@/components/smart";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TrendingUp, Search, Users, Award, Target, BarChart3 } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { initials } from "@/lib/utils";
import { cn } from "@/lib/utils";

export default function HodPerformancePage() {
  const { user, roles } = useAuth();
  const hodRole = roles.find((r) => r.role === "head_of_department");
  const departmentId = hodRole?.department_id ?? null;

  const [search, setSearch] = useState("");
  const [semesterId, setSemesterId] = useState<string>("all");

  // Active semesters
  const { data: semesters = [] } = useQuery({
    queryKey: ["hod-perf-semesters"],
    queryFn: async () => {
      const { data } = await supabase
        .from("semesters")
        .select("id, type, academic_year:academic_years(name)")
        .order("created_at", { ascending: false })
        .limit(8);
      return data ?? [];
    },
  });

  // Teachers in department
  const { data: teachers = [], isLoading: loadingTeachers } = useQuery({
    queryKey: ["hod-perf-teachers", departmentId],
    enabled: !!departmentId,
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_profiles")
        .select("user_id, position, profile:profiles(first_name, last_name, email, avatar_url)")
        .eq("department_id", departmentId!)
        .is("deleted_at", null);
      return data ?? [];
    },
  });

  // Loads (teacher → group/subject/semester)
  const { data: loads = [], isLoading: loadingLoads } = useQuery({
    queryKey: ["hod-perf-loads", departmentId, semesterId, teachers.length],
    enabled: !!departmentId && teachers.length > 0,
    queryFn: async () => {
      const ids = (teachers as any[]).map((t) => t.user_id).filter(Boolean);
      if (ids.length === 0) return [];
      let q = supabase
        .from("teacher_loads")
        .select("teacher_id, subject_id, group_id, semester_id")
        .in("teacher_id", ids)
        .is("deleted_at", null);
      if (semesterId !== "all") q = q.eq("semester_id", semesterId);
      const { data } = await q;
      return data ?? [];
    },
  });

  // Final results matching the loads (subject_id + semester_id keys)
  const { data: results = [], isLoading: loadingResults } = useQuery({
    queryKey: ["hod-perf-results", loads.length, semesterId],
    enabled: loads.length > 0,
    queryFn: async () => {
      const subjIds = Array.from(new Set((loads as any[]).map((l) => l.subject_id))) as string[];
      const semIds = Array.from(new Set((loads as any[]).map((l) => l.semester_id))) as string[];
      const { data } = await supabase
        .from("final_results")
        .select("student_id, subject_id, semester_id, final_score, is_passed")
        .in("subject_id", subjIds)
        .in("semester_id", semIds);
      // Filter to students enrolled in the matching groups
      const groupKey = new Set(
        (loads as any[]).map((l) => `${l.subject_id}|${l.semester_id}|${l.group_id}`)
      );
      // Need student→group mapping; fetch students for the listed groups
      const groupIds = Array.from(new Set((loads as any[]).map((l) => l.group_id))) as string[];
      const { data: students } = await supabase
        .from("students")
        .select("id, group_id")
        .in("group_id", groupIds)
        .is("deleted_at", null);
      const studentGroup = new Map((students ?? []).map((s: any) => [s.id, s.group_id]));
      // Map back: result -> teacher via load lookup
      const loadMap = new Map<string, string>();
      (loads as any[]).forEach((l) => {
        loadMap.set(`${l.subject_id}|${l.semester_id}|${l.group_id}`, l.teacher_id);
      });
      return (data ?? [])
        .map((r: any) => {
          const gid = studentGroup.get(r.student_id);
          if (!gid) return null;
          const teacherId = loadMap.get(`${r.subject_id}|${r.semester_id}|${gid}`);
          if (!teacherId) return null;
          return { ...r, teacher_id: teacherId };
        })
        .filter(Boolean) as any[];
    },
  });

  const isLoading = loadingTeachers || loadingLoads || loadingResults;

  const rows = useMemo(() => {
    return (teachers as any[]).map((t) => {
      const tr = (results as any[]).filter((r) => r.teacher_id === t.user_id);
      const total = tr.length;
      const sum = tr.reduce((a, r: any) => a + (Number(r.final_score) || 0), 0);
      const avg = total ? sum / total : 0;
      const passed = tr.filter((r: any) => r.is_passed === true).length;
      const passRate = total ? Math.round((passed / total) * 100) : 0;
      return {
        teacherId: t.user_id,
        name: `${t.profile?.last_name ?? ""} ${t.profile?.first_name ?? ""}`.trim() || "—",
        email: t.profile?.email ?? "",
        avatarUrl: t.profile?.avatar_url ?? null,
        position: t.position ?? "Омӯзгор",
        total,
        avg: Number(avg.toFixed(1)),
        passRate,
      };
    });
  }, [teachers, results]);

  const filtered = useMemo(() => {
    if (!search.trim()) return rows;
    const s = search.toLowerCase();
    return rows.filter((r) => r.name.toLowerCase().includes(s) || r.email.toLowerCase().includes(s));
  }, [rows, search]);

  const summary = useMemo(() => {
    const evaluated = rows.filter((r) => r.total > 0);
    const totalGrades = rows.reduce((a, r) => a + r.total, 0);
    const overallAvg = evaluated.length
      ? evaluated.reduce((a, r) => a + r.avg, 0) / evaluated.length
      : 0;
    const overallPass = evaluated.length
      ? evaluated.reduce((a, r) => a + r.passRate, 0) / evaluated.length
      : 0;
    return {
      teachers: rows.length,
      totalGrades,
      overallAvg: Number(overallAvg.toFixed(1)),
      overallPass: Math.round(overallPass),
    };
  }, [rows]);

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
            <TrendingUp className="h-3.5 w-3.5" /> Натиҷаҳо
          </div>
          <h1 className="text-2xl font-black tracking-tight">Натиҷаҳои омӯзгорони кафедра</h1>
          <p className="text-sm text-muted-foreground">
            Миёнаи баҳо ва фоизи муваффақият аз рӯи фанҳои таҳти омӯзгор
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={semesterId} onValueChange={setSemesterId}>
            <SelectTrigger className="w-[220px] h-10 rounded-xl">
              <SelectValue placeholder="Семестр" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Ҳамаи семестрҳо</SelectItem>
              {(semesters as any[]).map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.academic_year?.name} · {s.type === "autumn" ? "Тирамоҳ" : "Баҳор"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Ҷустуҷӯи омӯзгор..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 w-[240px] pl-9 rounded-xl"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <SmartStatCard label="Омӯзгорон" value={summary.teachers} icon={Users} tone="indigo" />
        <SmartStatCard label="Шумораи баҳоҳо" value={summary.totalGrades} icon={BarChart3} tone="info" />
        <SmartStatCard label="Миёнаи умумӣ" value={summary.overallAvg || "—"} icon={Award} tone="amber" />
        <SmartStatCard label="Муваффақият" value={`${summary.overallPass}%`} icon={Target} tone="emerald" />
      </div>

      <SmartCard title="Омӯзгорон" icon={TrendingUp} className="overflow-hidden">
        <div className="overflow-x-auto -mx-6">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-[10px] uppercase tracking-widest text-muted-foreground">
              <tr>
                <th className="px-6 py-3 text-left font-black">Омӯзгор</th>
                <th className="px-6 py-3 text-center font-black">Шумораи баҳо</th>
                <th className="px-6 py-3 text-center font-black">Миёна</th>
                <th className="px-6 py-3 text-center font-black">% муваффақият</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td className="px-6 py-4"><Skeleton className="h-10 w-48" /></td>
                    <td className="px-6 py-4 text-center"><Skeleton className="h-5 w-10 mx-auto" /></td>
                    <td className="px-6 py-4 text-center"><Skeleton className="h-5 w-12 mx-auto" /></td>
                    <td className="px-6 py-4 text-center"><Skeleton className="h-5 w-14 mx-auto" /></td>
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12">
                    <SmartEmptyState
                      icon={Users}
                      title="Маълумот ёфт нашуд"
                      description={
                        !departmentId
                          ? "Шумо ба кафедра вобаста нестед"
                          : "Дар ин филтр омӯзгор ё натиҷа нест"
                      }
                    />
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.teacherId} className="hover:bg-muted/20 transition-colors">
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9">
                          {r.avatarUrl && <img src={r.avatarUrl} alt="" className="object-cover" />}
                          <AvatarFallback className="bg-primary/10 text-primary text-xs font-black">
                            {initials(r.name.split(" ")[0], r.name.split(" ")[1])}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="font-bold text-foreground truncate">{r.name}</div>
                          <div className="text-[11px] text-muted-foreground truncate">{r.position}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-3 text-center font-mono text-sm">{r.total}</td>
                    <td className="px-6 py-3 text-center">
                      <Badge variant="outline" className="font-mono">
                        {r.total ? r.avg.toFixed(1) : "—"}
                      </Badge>
                    </td>
                    <td className="px-6 py-3 text-center">
                      <Badge
                        className={cn(
                          "font-bold",
                          r.total === 0
                            ? "bg-muted text-muted-foreground"
                            : r.passRate >= 80
                            ? "bg-emerald-600 hover:bg-emerald-600 text-white"
                            : r.passRate >= 60
                            ? "bg-amber-500 hover:bg-amber-500 text-white"
                            : "bg-rose-600 hover:bg-rose-600 text-white"
                        )}
                      >
                        {r.total ? `${r.passRate}%` : "—"}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </SmartCard>
    </div>
  );
}
