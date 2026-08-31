import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Users, Search, GraduationCap, Calendar, ShieldCheck, Building2,
  ChevronRight, UserCheck, Clock, Layers,
} from "lucide-react";
import { format } from "date-fns";
import { initials } from "@/lib/utils";

export default function ExamProctorsPage() {
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [examSearch, setExamSearch] = useState("");

  const { data: teachers = [], isLoading: loadingTeachers } = useQuery({
    queryKey: ["proctor-teachers"],
    queryFn: async () => {
      const { data: roleRows } = await supabase
        .from("user_roles")
        .select("user_id, department_id")
        .eq("role", "teacher")
        .is("revoked_at", null);
      const userIds = [...new Set((roleRows ?? []).map((r: any) => r.user_id).filter(Boolean))];
      if (!userIds.length) return [];

      const deptMap = new Map((roleRows ?? []).map((r: any) => [r.user_id, r.department_id]));

      const [profilesRes, tpRes] = await Promise.all([
        supabase.from("profiles").select("user_id, first_name, last_name, email").in("user_id", userIds),
        supabase.from("teacher_profiles").select("user_id, position, academic_degree, is_full_time").in("user_id", userIds).is("deleted_at", null),
      ]);

      const profilesMap = new Map((profilesRes.data ?? []).map((p: any) => [p.user_id, p]));
      const tpMap = new Map((tpRes.data ?? []).map((t: any) => [t.user_id, t]));

      return userIds.map(uid => ({
        user_id: uid,
        profile: profilesMap.get(uid) ?? null,
        tp: tpMap.get(uid) ?? null,
        department_id: deptMap.get(uid) ?? null,
      }));
    },
  });

  const { data: departments = [] } = useQuery({
    queryKey: ["departments-select"],
    queryFn: async () => {
      const { data } = await supabase.from("departments").select("id, name_tg").is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });

  const { data: upcomingExams = [], isLoading: loadingExams } = useQuery({
    queryKey: ["upcoming-exams-proctors"],
    queryFn: async () => {
      const today = new Date().toISOString().split("T")[0];
      const { data } = await supabase
        .from("exams")
        .select("id, title, exam_date, start_time, end_time, location, session, status, max_score, group:groups(name), subject:subjects(name_tg)")
        .gte("exam_date", today)
        .in("status", ["scheduled", "active"])
        .order("exam_date", { ascending: true })
        .limit(30);
      return data ?? [];
    },
  });

  const SESSION_LABELS: Record<string, string> = {
    regular: "Асосӣ",
    retake1: "Такрорӣ-1",
    retake2: "Такрорӣ-2",
    commission: "Комиссия",
  };

  const SESSION_COLORS: Record<string, { bg: string; color: string }> = {
    regular: { bg: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" },
    retake1: { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
    retake2: { bg: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)" },
    commission: { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 72% 42%)" },
  };

  const filteredTeachers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teachers.filter((t) => {
      const name = `${t.profile?.last_name ?? ""} ${t.profile?.first_name ?? ""}`.toLowerCase();
      const pos = (t.tp?.position ?? "").toLowerCase();
      const matchSearch = !q || name.includes(q) || pos.includes(q);
      const matchDept = deptFilter === "all" || t.department_id === deptFilter;
      return matchSearch && matchDept;
    });
  }, [teachers, search, deptFilter]);

  const filteredExams = useMemo(() => {
    const q = examSearch.trim().toLowerCase();
    if (!q) return upcomingExams;
    return (upcomingExams as any[]).filter((e) =>
      (e.title ?? "").toLowerCase().includes(q) ||
      (e.subject?.name_tg ?? "").toLowerCase().includes(q) ||
      (e.group?.name ?? "").toLowerCase().includes(q)
    );
  }, [upcomingExams, examSearch]);

  const stats = [
    { label: "Назоратчиён", value: teachers.length, icon: Users, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: "Имтиҳонҳои наздик", value: upcomingExams.length, icon: Calendar, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
    { label: "Кафедраҳо", value: departments.length, icon: Building2, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: "Дар штат", value: teachers.filter((t) => t.tp?.is_full_time).length, icon: ShieldCheck, color: "hsl(346 72% 42%)", bg: "hsl(346 78% 52% / 0.12)" },
  ];

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Назоратчиёни имтиҳонот</h1>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Рӯйхати омӯзгороне, ки ҳамчун назоратчӣ таъин мешаванд</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Teachers list */}
        <div className="lg:col-span-2 rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
                <UserCheck className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                Рӯйхати назоратчиён
                <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{filteredTeachers.length}</span>
              </h3>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 mt-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                <Input
                  className="pl-9 h-9 rounded-xl text-[13px]"
                  placeholder="Ҷустуҷӯ бо ном ё вазифа..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Select value={deptFilter} onValueChange={setDeptFilter}>
                <SelectTrigger className="w-full sm:w-[220px] h-9 rounded-xl text-[13px]">
                  <SelectValue placeholder="Кафедра" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Ҳамаи кафедраҳо</SelectItem>
                  {(departments as any[]).map((d) => (
                    <SelectItem key={d.id} value={d.id}>{d.name_tg}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="divide-y max-h-[520px] overflow-y-auto" style={{ borderColor: "hsl(var(--border))" }}>
            {loadingTeachers ? (
              Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3.5 px-5 py-3.5">
                  <div className="w-9 h-9 rounded-full animate-pulse" style={{ background: "hsl(var(--muted))" }} />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 rounded animate-pulse w-2/3" style={{ background: "hsl(var(--muted))" }} />
                    <div className="h-3 rounded animate-pulse w-1/3" style={{ background: "hsl(var(--muted))" }} />
                  </div>
                </div>
              ))
            ) : filteredTeachers.length === 0 ? (
              <div className="py-16 flex flex-col items-center gap-3">
                <Users className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
                <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Назоратчӣ ёфт нашуд</p>
              </div>
            ) : (
              filteredTeachers.map((t) => (
                <div
                  key={t.user_id}
                  className="group flex items-center justify-between gap-3.5 px-5 py-3.5 transition-colors"
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Avatar className="h-9 w-9 flex-shrink-0">
                      <AvatarFallback className="text-[11px] font-bold" style={{ background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }}>
                        {initials(t.profile?.first_name, t.profile?.last_name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>
                        {t.profile?.last_name} {t.profile?.first_name}
                      </p>
                      <p className="text-[11px] font-medium truncate" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {t.tp?.position ?? "Омӯзгор"}
                        {t.tp?.academic_degree ? ` · ${t.tp.academic_degree}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <Badge
                      className="font-semibold rounded-lg text-[10px] border-0"
                      style={t.tp?.is_full_time
                        ? { background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }
                        : { background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}
                    >
                      {t.tp?.is_full_time ? "Штат" : "Ширкатӣ"}
                    </Badge>
                    <ChevronRight className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: "hsl(var(--primary))" }} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Upcoming exams needing proctors */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
              <Layers className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
              Имтиҳонҳои наздик
            </h3>
            <div className="relative mt-3">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              <Input
                className="pl-9 h-9 rounded-xl text-[13px]"
                placeholder="Ҷустуҷӯи имтиҳон..."
                value={examSearch}
                onChange={(e) => setExamSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="divide-y max-h-[480px] overflow-y-auto" style={{ borderColor: "hsl(var(--border))" }}>
            {loadingExams ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="p-4 space-y-2">
                  <div className="h-3.5 rounded animate-pulse w-3/4" style={{ background: "hsl(var(--muted))" }} />
                  <div className="h-3 rounded animate-pulse w-1/2" style={{ background: "hsl(var(--muted))" }} />
                </div>
              ))
            ) : filteredExams.length === 0 ? (
              <div className="py-14 flex flex-col items-center gap-3">
                <Calendar className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
                <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Имтиҳон нест</p>
              </div>
            ) : (
              (filteredExams as any[]).map((exam) => {
                const sc = SESSION_COLORS[exam.session] ?? SESSION_COLORS.regular;
                return (
                  <div key={exam.id} className="p-4 transition-colors"
                    onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <p className="text-[13px] font-semibold leading-tight" style={{ color: "hsl(var(--foreground))" }}>{exam.subject?.name_tg ?? exam.title}</p>
                      <Badge className="font-semibold rounded-lg text-[10px] border-0 flex-shrink-0" style={{ background: sc.bg, color: sc.color }}>
                        {SESSION_LABELS[exam.session] ?? exam.session}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <span className="flex items-center gap-1">
                        <GraduationCap className="h-3 w-3" />
                        {exam.group?.name ?? "—"}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {exam.start_time?.slice(0, 5)} – {exam.end_time?.slice(0, 5)}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold" style={{ color: "hsl(var(--primary))" }}>
                      <Calendar className="h-3 w-3" />
                      {format(new Date(exam.exam_date), "dd.MM.yyyy")}
                      {exam.location && (
                        <span className="font-medium ml-1" style={{ color: "hsl(var(--muted-foreground))" }}>· {exam.location}</span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
