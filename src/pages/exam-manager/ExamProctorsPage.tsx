import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Users, Search, GraduationCap, Calendar, ShieldCheck, Building2,
  UserCheck, Clock, Layers, Plus, Trash2, Loader2, AlertTriangle, X, Gavel,
} from "lucide-react";
import { format } from "date-fns";
import { initials } from "@/lib/utils";
import { confirmDialog } from "@/lib/confirmDialog";
import { logAudit } from "@/lib/auditLog";
import { toast } from "sonner";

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

const STATUS_LABELS: Record<string, string> = {
  draft: "Лоиҳа",
  scheduled: "Банақша гирифташуда",
  active: "Ҷараён дорад",
  completed: "Тамомшуда",
  archived: "Бойгонӣ",
};

const PROCTOR_ROLE_LABELS: Record<string, string> = {
  chair: "Раиси комиссия",
  secretary: "Котиб",
  proctor: "Назоратчӣ",
};

const PROCTOR_ROLE_TONES: Record<string, { bg: string; color: string }> = {
  chair: { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 72% 42%)" },
  secretary: { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
  proctor: { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
};

const displayTitle = (e: any) => `${e.subject?.name_tg ?? "—"} — ${e.group?.name ?? "—"}`;

export default function ExamProctorsPage() {
  const { user, hasAnyRole } = useAuth();
  const canManage = hasAnyRole(["super_admin", "exam_manager", "dean", "vice_dean"]);
  const qc = useQueryClient();

  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [examSearch, setExamSearch] = useState("");

  const [assignExam, setAssignExam] = useState<any | null>(null);
  const [pickTeacher, setPickTeacher] = useState("");
  const [pickRole, setPickRole] = useState("proctor");

  const [teacherDetail, setTeacherDetail] = useState<any | null>(null);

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
      const { data, error } = await supabase
        .from("exams")
        .select("id, semester_id, subject_id, group_id, examiner_id, classroom_id, exam_date, duration_minutes, session, status, is_published, notes, group:groups(name), subject:subjects(name_tg, code), classroom:classrooms(building, number)")
        .gte("exam_date", today)
        .in("status", ["scheduled", "active"])
        .order("exam_date", { ascending: true })
        .limit(30);
      if (error) throw error;
      return data ?? [];
    },
  });

  // exam_proctors doesn't have a declared FK to profiles, so this is a raw
  // fetch of all assignment rows for the visible upcoming exams; teacher
  // names are resolved via the same two-step profiles pattern below.
  const examIds = useMemo(() => (upcomingExams as any[]).map((e) => e.id), [upcomingExams]);

  const { data: proctorRows = [], isLoading: loadingProctorRows } = useQuery({
    queryKey: ["exam-proctor-rows", examIds],
    enabled: examIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exam_proctors")
        .select("id, exam_id, teacher_id, role, assigned_at, notes")
        .in("exam_id", examIds);
      if (error) throw error;
      return data ?? [];
    },
  });

  // Union of all teacher_ids we need names for: exam_proctors assignees +
  // every visible exam's examiner_id (shown as the grading examiner).
  const neededTeacherIds = useMemo(() => {
    const ids = new Set<string>();
    for (const r of proctorRows as any[]) if (r.teacher_id) ids.add(r.teacher_id);
    for (const e of upcomingExams as any[]) if (e.examiner_id) ids.add(e.examiner_id);
    return [...ids];
  }, [proctorRows, upcomingExams]);

  const { data: neededProfiles = [] } = useQuery({
    queryKey: ["exam-proctor-profiles", neededTeacherIds],
    enabled: neededTeacherIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", neededTeacherIds);
      if (error) throw error;
      return data ?? [];
    },
  });
  const profileMap = useMemo(() => new Map((neededProfiles as any[]).map((p) => [p.user_id, p])), [neededProfiles]);
  const profName = (id: string | null | undefined) => {
    if (!id) return "—";
    const p = profileMap.get(id);
    return p ? `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() : "—";
  };

  const proctorsByExam = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const r of proctorRows as any[]) {
      const list = map.get(r.exam_id) ?? [];
      list.push(r);
      map.set(r.exam_id, list);
    }
    return map;
  }, [proctorRows]);

  // Teachers already assigned on this exam are excluded from the "add" picker.
  const assignedTeacherIdsForOpenExam = useMemo(() => {
    if (!assignExam) return new Set<string>();
    return new Set((proctorsByExam.get(assignExam.id) ?? []).map((r: any) => r.teacher_id));
  }, [assignExam, proctorsByExam]);

  const teacherOptionsForAssign = useMemo(
    () => (teachers as any[]).filter((t) => !assignedTeacherIdsForOpenExam.has(t.user_id)),
    [teachers, assignedTeacherIdsForOpenExam]
  );

  const assign = useMutation({
    mutationFn: async ({ exam_id, teacher_id, role }: { exam_id: string; teacher_id: string; role: string }) => {
      const { data, error } = await supabase
        .from("exam_proctors")
        .insert({ exam_id, teacher_id, role, assigned_by: user?.id })
        .select("id")
        .single();
      if (error) throw error;
      await logAudit({
        action: "proctor.assigned",
        resource_type: "exam_proctors",
        resource_id: data?.id,
        details: { exam_id, teacher_id, role },
        user_id: user?.id,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["exam-proctor-rows"] });
      toast.success("Таъин илова шуд");
      setPickTeacher("");
      setPickRole("proctor");
    },
    onError: (e: any) => toast.error(e.message ?? "Хатои номаълум"),
  });

  const unassign = useMutation({
    mutationFn: async (row: any) => {
      const { error } = await supabase.from("exam_proctors").delete().eq("id", row.id);
      if (error) throw error;
      await logAudit({
        action: "proctor.removed",
        resource_type: "exam_proctors",
        resource_id: row.id,
        details: { exam_id: row.exam_id, teacher_id: row.teacher_id, role: row.role },
        user_id: user?.id,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["exam-proctor-rows"] });
      toast.success("Таъин бекор шуд");
    },
    onError: (e: any) => toast.error(e.message ?? "Хатои номаълум"),
  });

  const handleRemove = async (row: any) => {
    const ok = await confirmDialog({
      title: "Таъини назоратчиро бекор мекунед?",
      description: `${PROCTOR_ROLE_LABELS[row.role] ?? row.role} — ${profName(row.teacher_id)}`,
      confirmText: "Бекор кардан",
      cancelText: "Не",
    });
    if (!ok) return;
    unassign.mutate(row);
  };

  const handleAdd = () => {
    if (!assignExam || !pickTeacher || !pickRole) return;
    assign.mutate({ exam_id: assignExam.id, teacher_id: pickTeacher, role: pickRole });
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
      displayTitle(e).toLowerCase().includes(q) ||
      (e.subject?.code ?? "").toLowerCase().includes(q)
    );
  }, [upcomingExams, examSearch]);

  // A teacher's own current/upcoming duties, shown in the detail panel.
  const dutiesForTeacher = useMemo(() => {
    if (!teacherDetail) return [];
    return (proctorRows as any[])
      .filter((r) => r.teacher_id === teacherDetail.user_id)
      .map((r) => ({ ...r, exam: (upcomingExams as any[]).find((e) => e.id === r.exam_id) }))
      .filter((r) => r.exam);
  }, [teacherDetail, proctorRows, upcomingExams]);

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
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Таъини раиси комиссия, котиб ва назоратчиён ба имтиҳонҳо</p>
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
                  className="group flex items-center justify-between gap-3.5 px-5 py-3.5 transition-colors cursor-pointer"
                  onClick={() => setTeacherDetail(t)}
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
            {loadingExams || loadingProctorRows ? (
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
                const assignedCount = (proctorsByExam.get(exam.id) ?? []).length;
                const understaffed = assignedCount === 0 && ["scheduled", "active", "completed"].includes(exam.status);
                return (
                  <div
                    key={exam.id}
                    className="p-4 transition-colors cursor-pointer"
                    onClick={() => setAssignExam(exam)}
                    onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <p className="text-[13px] font-semibold leading-tight" style={{ color: "hsl(var(--foreground))" }}>{displayTitle(exam)}</p>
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
                        {exam.duration_minutes} дақ.
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold" style={{ color: "hsl(var(--primary))" }}>
                      <Calendar className="h-3 w-3" />
                      {exam.exam_date ? format(new Date(exam.exam_date), "dd.MM.yyyy HH:mm") : "—"}
                      {exam.classroom && (
                        <span className="font-medium ml-1" style={{ color: "hsl(var(--muted-foreground))" }}>· {exam.classroom.building}-{exam.classroom.number}</span>
                      )}
                    </div>
                    <div className="mt-2">
                      {understaffed ? (
                        <Badge className="font-semibold rounded-lg text-[10px] border-0 gap-1" style={{ background: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" }}>
                          <AlertTriangle className="h-3 w-3" />
                          Назоратчӣ таъин нашудааст
                        </Badge>
                      ) : (
                        <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                          {assignedCount} назоратчӣ таъин шуд
                        </Badge>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Assignment dialog */}
      <Dialog open={!!assignExam} onOpenChange={(v) => !v && setAssignExam(null)}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                <Gavel className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />
              </div>
              <div>
                <DialogTitle className="text-[15px] font-bold">{assignExam ? displayTitle(assignExam) : ""}</DialogTitle>
                <p className="text-[11.5px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {assignExam?.exam_date ? format(new Date(assignExam.exam_date), "dd.MM.yyyy HH:mm") : ""}
                </p>
              </div>
            </div>
          </DialogHeader>

          <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
            {/* Examiner (separate from exam_proctors) */}
            {assignExam && (
              <div className="p-3 rounded-xl flex items-center justify-between" style={{ background: "hsl(var(--muted)/0.4)", border: "1px solid hsl(var(--border))" }}>
                <div>
                  <p className="text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Имтиҳонсанҷи асосӣ</p>
                  <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{profName(assignExam.examiner_id)}</p>
                </div>
                <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                  {STATUS_LABELS[assignExam.status] ?? assignExam.status}
                </Badge>
              </div>
            )}

            {/* Current assignments */}
            <div className="space-y-2">
              <p className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Таъиншудагон</p>
              {assignExam && (proctorsByExam.get(assignExam.id) ?? []).length === 0 ? (
                <div className="py-6 flex flex-col items-center gap-2 rounded-xl" style={{ background: "hsl(var(--muted)/0.3)" }}>
                  <AlertTriangle className="h-5 w-5" style={{ color: "hsl(38 84% 38%)" }} />
                  <p className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳанӯз касе таъин нашудааст</p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {(assignExam ? proctorsByExam.get(assignExam.id) ?? [] : []).map((row: any) => {
                    const rt = PROCTOR_ROLE_TONES[row.role] ?? PROCTOR_ROLE_TONES.proctor;
                    return (
                      <div key={row.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl" style={{ border: "1px solid hsl(var(--border))" }}>
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar className="h-7 w-7 flex-shrink-0">
                            <AvatarFallback className="text-[10px] font-bold" style={{ background: rt.bg, color: rt.color }}>
                              {initials(profileMap.get(row.teacher_id)?.first_name, profileMap.get(row.teacher_id)?.last_name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{profName(row.teacher_id)}</p>
                            <Badge className="font-semibold rounded-lg text-[9.5px] border-0 mt-0.5" style={{ background: rt.bg, color: rt.color }}>
                              {PROCTOR_ROLE_LABELS[row.role] ?? row.role}
                            </Badge>
                          </div>
                        </div>
                        {canManage && (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 rounded-lg flex-shrink-0"
                            disabled={unassign.isPending}
                            onClick={() => handleRemove(row)}
                          >
                            <Trash2 className="h-3.5 w-3.5" style={{ color: "hsl(0 72% 44%)" }} />
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Add new assignment */}
            {canManage && (
              <div className="space-y-2 pt-1" style={{ borderTop: "1px solid hsl(var(--border))" }}>
                <p className="text-[11.5px] font-semibold pt-3" style={{ color: "hsl(var(--muted-foreground))" }}>Таъини нав</p>
                <div className="grid grid-cols-2 gap-2">
                  <Select value={pickTeacher} onValueChange={setPickTeacher}>
                    <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Омӯзгор…" /></SelectTrigger>
                    <SelectContent className="max-h-[280px]">
                      {teacherOptionsForAssign.map((t: any) => (
                        <SelectItem key={t.user_id} value={t.user_id}>
                          {t.profile?.last_name} {t.profile?.first_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={pickRole} onValueChange={setPickRole}>
                    <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(PROCTOR_ROLE_LABELS).map(([k, v]) => (
                        <SelectItem key={k} value={k}>{v}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  className="w-full h-10 rounded-xl text-[13px] gap-1.5"
                  disabled={!pickTeacher || assign.isPending}
                  onClick={handleAdd}
                >
                  {assign.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  Илова кардан
                </Button>
              </div>
            )}
          </div>

          <DialogFooter className="px-6 pb-6" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setAssignExam(null)} className="rounded-xl text-[13px] w-full">Пӯшидан</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Teacher detail dialog: current/upcoming duties */}
      <Dialog open={!!teacherDetail} onOpenChange={(v) => !v && setTeacherDetail(null)}>
        <DialogContent className="max-w-md rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <Avatar className="h-10 w-10">
                <AvatarFallback className="text-[12px] font-bold" style={{ background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }}>
                  {initials(teacherDetail?.profile?.first_name, teacherDetail?.profile?.last_name)}
                </AvatarFallback>
              </Avatar>
              <div>
                <DialogTitle className="text-[15px] font-bold">{teacherDetail?.profile?.last_name} {teacherDetail?.profile?.first_name}</DialogTitle>
                <p className="text-[11.5px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{teacherDetail?.tp?.position ?? "Омӯзгор"}</p>
              </div>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-2 max-h-[60vh] overflow-y-auto">
            <p className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Вазифаҳои наздик</p>
            {dutiesForTeacher.length === 0 ? (
              <div className="py-8 flex flex-col items-center gap-2">
                <X className="h-5 w-5" style={{ color: "hsl(var(--muted-foreground))" }} />
                <p className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Вазифаи наздик нест</p>
              </div>
            ) : (
              dutiesForTeacher.map((d: any) => {
                const rt = PROCTOR_ROLE_TONES[d.role] ?? PROCTOR_ROLE_TONES.proctor;
                return (
                  <div key={d.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl" style={{ border: "1px solid hsl(var(--border))" }}>
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{displayTitle(d.exam)}</p>
                      <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {d.exam.exam_date ? format(new Date(d.exam.exam_date), "dd.MM.yyyy HH:mm") : "—"}
                      </p>
                    </div>
                    <Badge className="font-semibold rounded-lg text-[9.5px] border-0 flex-shrink-0" style={{ background: rt.bg, color: rt.color }}>
                      {PROCTOR_ROLE_LABELS[d.role] ?? d.role}
                    </Badge>
                  </div>
                );
              })
            )}
          </div>
          <DialogFooter className="px-6 pb-6" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setTeacherDetail(null)} className="rounded-xl text-[13px] w-full">Пӯшидан</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
