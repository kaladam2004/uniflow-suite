import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import {
  User, CalendarDays, BookOpen, TrendingUp,
  GraduationCap, FileCheck, Home, AlertTriangle, ScrollText,
  Printer, CalendarClock, Library,
} from "lucide-react";

function initials(first?: string | null, last?: string | null) {
  return `${first?.[0] ?? ""}${last?.[0] ?? ""}`.toUpperCase() || "?";
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="flex justify-between py-1.5 text-sm border-b last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-right">{value}</span>
    </div>
  );
}

function StatCard({ label, value, color = "default" }: { label: string; value: string | number; color?: "default" | "green" | "red" | "yellow" }) {
  const colorMap = {
    default: "bg-muted/40",
    green: "bg-green-50 dark:bg-green-950",
    red: "bg-red-50 dark:bg-red-950",
    yellow: "bg-yellow-50 dark:bg-yellow-950",
  };
  return (
    <div className={`rounded-lg p-4 ${colorMap[color]} space-y-1`}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  );
}

const gradeColor: Record<string, string> = {
  A: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  B: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  C: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  D: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  F: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

const contractStatusLabel: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  not_submitted: { label: "Ирсол нашудааст", variant: "secondary" },
  submitted:     { label: "Ирсол шуд", variant: "outline" },
  verified:      { label: "Тасдиқ шуд", variant: "default" },
  rejected:      { label: "Рад шуд", variant: "destructive" },
};

// ═════════════════════════════════════════════════════════════
export default function StudentProfilePage() {
  const { user } = useAuth();

  // ── base profile ──────────────────────────────────────────
  const { data: profile } = useQuery({
    queryKey: ["profile", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", user!.id)
        .single();
      return data;
    },
    enabled: !!user,
  });

  // ── student record ────────────────────────────────────────
  const { data: student } = useQuery({
    queryKey: ["student-self", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select(`
          *,
          faculty:faculties(id, name_tg),
          group:groups(id, name, code),
          department:departments(id, name_tg)
        `)
        .eq("user_id", user!.id)
        .maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  // ── attendance summary ────────────────────────────────────
  const { data: attendance = [] } = useQuery({
    queryKey: ["student-attendance", student?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("attendance")
        .select("status, lesson_instance_id")
        .eq("student_id", student!.id);
      return data ?? [];
    },
    enabled: !!student?.id,
  });

  const totalLessons = attendance.length;
  const presentCount = attendance.filter(a => a.status === "present").length;
  const attendancePct = totalLessons > 0 ? Math.round((presentCount / totalLessons) * 100) : 0;

  // ── ratings ───────────────────────────────────────────────
  const { data: ratings = [] } = useQuery({
    queryKey: ["student-ratings", student?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("ratings")
        .select("*, subject:subjects(name_tg, code)")
        .eq("student_id", student!.id)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
    enabled: !!student?.id,
  });

  // ── final results ─────────────────────────────────────────
  const { data: results = [] } = useQuery({
    queryKey: ["student-results", student?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("final_results")
        .select("*, subject:subjects(name_tg, code), semester:semesters(type, academic_year_id)")
        .eq("student_id", student!.id)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
    enabled: !!student?.id,
  });

  // ── exams ─────────────────────────────────────────────────
  const { data: exams = [] } = useQuery({
    queryKey: ["student-exams", student?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("exam_results")
        .select(`
          *,
          exam:exams(
            exam_date, session,
            subject:subjects(name_tg, code)
          )
        `)
        .eq("student_id", student!.id)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
    enabled: !!student?.id,
  });

  // ── contract ──────────────────────────────────────────────
  const { data: contract } = useQuery({
    queryKey: ["student-contract", student?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("student_contracts")
        .select("*, history:contract_status_history(*)")
        .eq("student_id", student!.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data;
    },
    enabled: !!student?.id,
  });

  // ── dorm application ──────────────────────────────────────
  const { data: dormApp } = useQuery({
    queryKey: ["student-dorm", student?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("dorm_applications")
        .select("*")
        .eq("student_id", student!.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data;
    },
    enabled: !!student?.id,
  });

  // ── homework ──────────────────────────────────────────────
  const { data: homework = [] } = useQuery({
    queryKey: ["student-homework", student?.id],
    queryFn: async () => {
      if (!student?.group_id) return [];
      const { data } = await supabase
        .from("homework_assignments")
        .select("*, subject:subjects(name_tg), submissions:homework_submissions(status, score, submitted_at)")
        .eq("group_id", student.group_id)
        .eq("status", "published")
        .order("due_date", { ascending: false })
        .limit(10);
      return data ?? [];
    },
    enabled: !!student?.group_id,
  });

  // ── schedule ──────────────────────────────────────────────
  const { data: schedule = [] } = useQuery({
    queryKey: ["student-schedule", student?.group_id],
    queryFn: async () => {
      if (!student?.group_id) return [];
      const { data } = await supabase
        .from("schedule_lessons")
        .select(`
          id, weekday, week_type, lesson_kind, subgroup,
          slot:time_slots(slot_number, start_time, end_time),
          subject:subjects(name_tg, code),
          classroom:classrooms(building, number),
          teacher:profiles!schedule_lessons_teacher_id_fkey(first_name, last_name)
        `)
        .eq("group_id", student.group_id)
        .order("weekday").order("time_slot_id");
      return data ?? [];
    },
    enabled: !!student?.group_id,
  });

  // ── syllabi ───────────────────────────────────────────────
  const { data: syllabi = [] } = useQuery({
    queryKey: ["student-syllabi", student?.group_id],
    queryFn: async () => {
      if (!student?.group_id) return [];
      const { data } = await supabase
        .from("syllabi")
        .select("id, title, status, subject:subjects(name_tg), teacher:profiles!syllabi_teacher_id_fkey(first_name, last_name)")
        .eq("group_id", student.group_id)
        .eq("status", "approved")
        .order("created_at", { ascending: false });
      return data ?? [];
    },
    enabled: !!student?.group_id,
  });

  // ── NB records ────────────────────────────────────────────
  const { data: nbRecords = [] } = useQuery({
    queryKey: ["student-nb", student?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("nb_records")
        .select("*, subject:subjects(name_tg, code)")
        .eq("student_id", student!.id)
        .eq("is_nb", true);
      return data ?? [];
    },
    enabled: !!student?.id,
  });

  const passedCount  = results.filter(r => r.is_passed).length;
  const failedCount  = results.filter(r => r.is_passed === false).length;
  const avgScore     = results.length
    ? (results.reduce((s, r) => s + (r.final_score ?? 0), 0) / results.length).toFixed(1)
    : "—";

  const educationLevelMap: Record<string, string> = {
    bachelor: "Бакалавр", specialist: "Мутахассис",
    master: "Магистр", phd: "PhD",
  };
  const studyFormMap: Record<string, string> = {
    full_time: "Рӯзона", part_time: "Ғоибона",
    evening: "Бегоҳӣ", distance: "Дурдаст",
  };
  const statusMap: Record<string, string> = {
    applicant: "Довталаб", active: "Фаъол",
    academic_leave: "Таътили академӣ", expelled: "Ихроҷ",
    graduated: "Хатмкарда", transferred: "Кӯчонда шуд",
  };

  const handlePrint = () => {
    window.print();
  };

  // ─────────────────────────────────────────────────────────
  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      {/* ── HEADER ── */}
      <Card>
        <CardContent className="flex flex-col sm:flex-row items-center sm:items-start gap-6 pt-6">
          <Avatar className="h-24 w-24 text-2xl">
            <AvatarImage src={profile?.avatar_url ?? undefined} />
            <AvatarFallback className="bg-primary text-primary-foreground">
              {initials(profile?.first_name, profile?.last_name)}
            </AvatarFallback>
          </Avatar>

          <div className="flex-1 space-y-1 text-center sm:text-left">
            <h1 className="text-2xl font-bold">
              {profile?.last_name} {profile?.first_name} {profile?.middle_name}
            </h1>
            {student?.student_id_number && (
              <p className="text-muted-foreground text-sm font-mono">
                ID: {student.student_id_number}
              </p>
            )}
            <p className="text-muted-foreground text-sm">{profile?.email}</p>

            <div className="flex flex-wrap gap-2 justify-center sm:justify-start pt-2">
              {student?.status && (
                <Badge variant={student.status === "active" ? "default" : "secondary"}>
                  {statusMap[student.status] ?? student.status}
                </Badge>
              )}
              {student?.faculty && <Badge variant="outline">{student.faculty.name_tg}</Badge>}
              {student?.group && <Badge variant="outline">{student.group.name}</Badge>}
              {student?.course && <Badge variant="secondary">{student.course}-курс</Badge>}
              {student?.education_level && (
                <Badge variant="secondary">{educationLevelMap[student.education_level] ?? student.education_level}</Badge>
              )}
            </div>
            <div className="pt-4 no-print">
              <Button variant="outline" size="sm" onClick={handlePrint}>
                <Printer className="h-4 w-4 mr-2" />
                Чопи профил
              </Button>
            </div>
          </div>

          {/* quick stats */}
          <div className="grid grid-cols-2 gap-2 shrink-0">
            <StatCard
              label="GPA"
              value={student?.gpa?.toFixed(2) ?? "0.00"}
              color={(student?.gpa ?? 0) >= 3 ? "green" : (student?.gpa ?? 0) >= 2 ? "yellow" : "red"}
            />
            <StatCard label="Қарзҳо (Credits)" value={student?.total_credits ?? "0"} />
            <StatCard
              label="Иштирок"
              value={`${attendancePct}%`}
              color={attendancePct >= 75 ? "green" : attendancePct >= 50 ? "yellow" : "red"}
            />
            <StatCard label="Дарс" value={totalLessons} />
          </div>
        </CardContent>
      </Card>

      {/* ── TABS ── */}
      <Tabs defaultValue="info">
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="info"><User className="h-3.5 w-3.5 mr-1" />Маълумот</TabsTrigger>
          <TabsTrigger value="schedule"><CalendarClock className="h-3.5 w-3.5 mr-1" />Ҷадвал</TabsTrigger>
          <TabsTrigger value="attendance"><CalendarDays className="h-3.5 w-3.5 mr-1" />Иштирок</TabsTrigger>
          <TabsTrigger value="ratings"><TrendingUp className="h-3.5 w-3.5 mr-1" />Рейтинг</TabsTrigger>
          <TabsTrigger value="exams"><GraduationCap className="h-3.5 w-3.5 mr-1" />Имтиҳонҳо</TabsTrigger>
          <TabsTrigger value="results"><ScrollText className="h-3.5 w-3.5 mr-1" />Натиҷаҳо</TabsTrigger>
          <TabsTrigger value="homework"><BookOpen className="h-3.5 w-3.5 mr-1" />Вазифа</TabsTrigger>
          <TabsTrigger value="syllabus"><Library className="h-3.5 w-3.5 mr-1" />Силлабус</TabsTrigger>
          <TabsTrigger value="contract"><FileCheck className="h-3.5 w-3.5 mr-1" />Шартнома</TabsTrigger>
          {nbRecords.length > 0 && (
            <TabsTrigger value="nb"><AlertTriangle className="h-3.5 w-3.5 mr-1 text-red-500" />НБ</TabsTrigger>
          )}
          {dormApp && (
            <TabsTrigger value="dorm"><Home className="h-3.5 w-3.5 mr-1" />Хобгоҳ</TabsTrigger>
          )}
        </TabsList>

        {/* ── INFO ── */}
        <TabsContent value="info">
          <Card>
            <CardHeader><CardTitle className="text-base">Маълумоти шахсӣ ва таҳсилотӣ</CardTitle></CardHeader>
            <CardContent className="space-y-6">
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase mb-2">Шахсӣ</p>
                <InfoRow label="Насаб, Ном, Отасм" value={`${profile?.last_name ?? ""} ${profile?.first_name ?? ""} ${profile?.middle_name ?? ""}`} />
                <InfoRow label="Санаи таваллуд" value={student?.birth_date ?? undefined} />
                <InfoRow label="Шаҳрвандӣ" value={student?.citizenship ?? undefined} />
                <InfoRow label="Суроға" value={student?.address ?? undefined} />
                <InfoRow label="Телефон" value={profile?.phone ?? undefined} />
                <InfoRow label="Почта" value={profile?.email ?? undefined} />
              </div>
              <Separator />
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase mb-2">Таҳсилотӣ</p>
                <InfoRow label="Факулта" value={student?.faculty?.name_tg ?? undefined} />
                <InfoRow label="Кафедра" value={student?.department?.name_tg ?? undefined} />
                <InfoRow label="Гурӯҳ" value={student?.group ? `${student.group.name} (${student.group.code})` : undefined} />
                <InfoRow label="Ихтисос" value={student?.specialty ?? undefined} />
                <InfoRow label="Курс" value={student?.course ? `${student.course}-курс` : undefined} />
                <InfoRow label="Шакли таҳсил" value={student?.study_form ? studyFormMap[student.study_form] : undefined} />
                <InfoRow label="Дараҷаи таҳсил" value={student?.education_level ? educationLevelMap[student.education_level] : undefined} />
                <InfoRow label="Соли қабул" value={student?.admission_year?.toString() ?? undefined} />
                <InfoRow label="Соли хатм" value={student?.graduation_year?.toString() ?? undefined} />
                <InfoRow label="Манбаи маблағгузорӣ" value={student?.funding_type === "budget" ? "Буҷет" : student?.funding_type === "contract" ? "Шартнома" : student?.funding_type ?? undefined} />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── SCHEDULE ── */}
        <TabsContent value="schedule">
          <Card>
            <CardHeader><CardTitle className="text-base">Ҷадвали дарсӣ</CardTitle></CardHeader>
            <CardContent>
              {schedule.length === 0 ? (
                <p className="text-sm text-muted-foreground italic py-4 text-center">Ҷадвал нест</p>
              ) : (
                <div className="space-y-4">
                  {["mon","tue","wed","thu","fri","sat"].map(day => {
                    const dayLessons = (schedule as any[]).filter(l => l.weekday === day);
                    if (!dayLessons.length) return null;
                    const dayNames: Record<string,string> = { mon:"Душанбе", tue:"Сешанбе", wed:"Чоршанбе", thu:"Панҷшанбе", fri:"Ҷумъа", sat:"Шанбе" };
                    return (
                      <div key={day}>
                        <p className="text-xs font-bold uppercase text-muted-foreground mb-2">{dayNames[day]}</p>
                        <div className="space-y-2">
                          {dayLessons.sort((a:any,b:any) => (a.slot?.slot_number ?? 0) - (b.slot?.slot_number ?? 0)).map((l:any) => (
                            <div key={l.id} className="flex items-center gap-3 p-3 rounded-md border">
                              <div className="text-center shrink-0 w-14">
                                <p className="text-xs font-bold">{l.slot?.start_time?.slice(0,5)}</p>
                                <p className="text-xs text-muted-foreground">{l.slot?.end_time?.slice(0,5)}</p>
                              </div>
                              <div className="flex-1">
                                <p className="font-medium text-sm">{l.subject?.name_tg}</p>
                                <p className="text-xs text-muted-foreground">
                                  {l.teacher?.last_name} {l.teacher?.first_name}
                                  {l.classroom && ` • ${l.classroom.building}-${l.classroom.number}`}
                                </p>
                              </div>
                              <Badge variant="outline" className="text-xs capitalize shrink-0">{l.lesson_kind}</Badge>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── ATTENDANCE ── */}
        <TabsContent value="attendance">
          <Card>
            <CardHeader><CardTitle className="text-base">Иштирок дар дарсҳо</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="flex-1">
                  <div className="flex justify-between text-sm mb-1">
                    <span>Умумӣ иштирок</span>
                    <span className="font-bold">{attendancePct}%</span>
                  </div>
                  <Progress value={attendancePct} className="h-3" />
                </div>
                <div className="text-right text-sm text-muted-foreground">
                  {presentCount} / {totalLessons} дарс
                </div>
              </div>

              <Separator />

              <div className="grid grid-cols-3 gap-3 text-center text-sm">
                <div className="p-3 rounded-lg bg-green-50 dark:bg-green-950">
                  <p className="text-2xl font-bold text-green-700 dark:text-green-300">{presentCount}</p>
                  <p className="text-muted-foreground">Иштирок</p>
                </div>
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950">
                  <p className="text-2xl font-bold text-red-700 dark:text-red-300">
                    {attendance.filter(a => a.status === "absent").length}
                  </p>
                  <p className="text-muted-foreground">Ғоиб</p>
                </div>
                <div className="p-3 rounded-lg bg-yellow-50 dark:bg-yellow-950">
                  <p className="text-2xl font-bold text-yellow-700 dark:text-yellow-300">
                    {attendance.filter(a => a.status === "late").length}
                  </p>
                  <p className="text-muted-foreground">Дер омад</p>
                </div>
              </div>

              {nbRecords.length > 0 && (
                <div className="mt-4 p-3 rounded-lg border border-red-200 bg-red-50 dark:bg-red-950 dark:border-red-800">
                  <div className="flex items-center gap-2 text-red-700 dark:text-red-300 font-medium mb-2">
                    <AlertTriangle className="h-4 w-4" />
                    НБ эълон шудааст ({nbRecords.length} фан)
                  </div>
                  {nbRecords.map(nb => (
                    <p key={nb.id} className="text-sm text-red-600 dark:text-red-400">
                      • {nb.subject?.name_tg} — {nb.absence_count} дарс ғоибӣ
                    </p>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── RATINGS ── */}
        <TabsContent value="ratings">
          <Card>
            <CardHeader><CardTitle className="text-base">Рейтинги семестрӣ</CardTitle></CardHeader>
            <CardContent>
              {ratings.length === 0 ? (
                <p className="text-sm text-muted-foreground italic py-4 text-center">Рейтинг ворид нашудааст</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-muted-foreground text-xs uppercase">
                        <th className="text-left py-2">Фан</th>
                        <th className="text-center py-2">R1</th>
                        <th className="text-center py-2">R2</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(
                        ratings.reduce<Record<string, { name: string; R1?: number; R2?: number }>>((acc, r) => {
                          const key = r.subject_id;
                          if (!acc[key]) acc[key] = { name: r.subject?.name_tg ?? r.subject_id };
                          acc[key][r.kind] = r.score;
                          return acc;
                        }, {})
                      ).map(([subId, row]) => (
                        <tr key={subId} className="border-b last:border-0 hover:bg-muted/30">
                          <td className="py-2 font-medium">{row.name}</td>
                          <td className="py-2 text-center">
                            {row.R1 !== undefined ? (
                              <Badge variant={row.R1 >= 60 ? "default" : "destructive"} className="text-xs">
                                {row.R1}
                              </Badge>
                            ) : <span className="text-muted-foreground">—</span>}
                          </td>
                          <td className="py-2 text-center">
                            {row.R2 !== undefined ? (
                              <Badge variant={row.R2 >= 60 ? "default" : "destructive"} className="text-xs">
                                {row.R2}
                              </Badge>
                            ) : <span className="text-muted-foreground">—</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── EXAMS ── */}
        <TabsContent value="exams">
          <Card>
            <CardHeader><CardTitle className="text-base">Имтиҳонҳо</CardTitle></CardHeader>
            <CardContent>
              {exams.length === 0 ? (
                <p className="text-sm text-muted-foreground italic py-4 text-center">Имтиҳон нест</p>
              ) : (
                <div className="space-y-2">
                  {exams.map(er => (
                    <div key={er.id} className="flex items-center justify-between p-3 rounded-md border">
                      <div>
                        <p className="font-medium text-sm">{er.exam?.subject?.name_tg}</p>
                        <p className="text-xs text-muted-foreground">
                          {er.exam?.session} • {er.exam?.exam_date ? new Date(er.exam.exam_date).toLocaleDateString("tg-TJ") : "—"}
                        </p>
                      </div>
                      <div className="text-right">
                        {er.is_absent ? (
                          <Badge variant="destructive">Ғоиб</Badge>
                        ) : er.score !== null && er.score !== undefined ? (
                          <Badge className="text-lg font-bold px-3 py-1">{er.score}</Badge>
                        ) : (
                          <Badge variant="secondary">Интизор</Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── FINAL RESULTS ── */}
        <TabsContent value="results">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Натиҷаҳои ниҳоӣ</CardTitle>
                <div className="text-sm text-muted-foreground">
                  Миёна: <span className="font-bold text-foreground">{avgScore}</span>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {results.length === 0 ? (
                <p className="text-sm text-muted-foreground italic py-4 text-center">Натиҷа нест</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-muted-foreground text-xs uppercase">
                        <th className="text-left py-2">Фан</th>
                        <th className="text-center py-2">R1</th>
                        <th className="text-center py-2">R2</th>
                        <th className="text-center py-2">Имт.</th>
                        <th className="text-center py-2">Ниҳоӣ</th>
                        <th className="text-center py-2">Баҳо</th>
                        <th className="text-center py-2">Ҳолат</th>
                      </tr>
                    </thead>
                    <tbody>
                      {results.map(r => (
                        <tr key={r.id} className="border-b last:border-0 hover:bg-muted/30">
                          <td className="py-2 font-medium">{r.subject?.name_tg}</td>
                          <td className="py-2 text-center text-muted-foreground">{r.r1_score ?? "—"}</td>
                          <td className="py-2 text-center text-muted-foreground">{r.r2_score ?? "—"}</td>
                          <td className="py-2 text-center text-muted-foreground">{r.exam_score ?? "—"}</td>
                          <td className="py-2 text-center font-bold">{r.final_score?.toFixed(1) ?? "—"}</td>
                          <td className="py-2 text-center">
                            {r.letter_grade ? (
                              <span className={`inline-block px-2 py-0.5 rounded text-xs font-bold ${gradeColor[r.letter_grade] ?? ""}`}>
                                {r.letter_grade} ({r.numeric_grade})
                              </span>
                            ) : "—"}
                          </td>
                          <td className="py-2 text-center">
                            {r.is_passed === null || r.is_passed === undefined ? (
                              <Badge variant="secondary" className="text-xs">Интизор</Badge>
                            ) : r.is_passed ? (
                              <Badge className="text-xs bg-green-600">Гузашт</Badge>
                            ) : (
                              <Badge variant="destructive" className="text-xs">Нагузашт</Badge>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── HOMEWORK ── */}
        <TabsContent value="homework">
          <Card>
            <CardHeader><CardTitle className="text-base">Вазифаҳои хонагӣ</CardTitle></CardHeader>
            <CardContent>
              {homework.length === 0 ? (
                <p className="text-sm text-muted-foreground italic py-4 text-center">Вазифа нест</p>
              ) : (
                <div className="space-y-3">
                  {homework.map(hw => {
                    const mySub = hw.submissions?.[0];
                    const isLate = mySub && new Date(mySub.submitted_at) > new Date(hw.due_date);
                    return (
                      <div key={hw.id} className="p-3 rounded-md border space-y-1">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-medium text-sm">{hw.title}</p>
                            <p className="text-xs text-muted-foreground">{hw.subject?.name_tg}</p>
                          </div>
                          <div className="text-right shrink-0">
                            {mySub ? (
                              <Badge variant={mySub.status === "graded" ? "default" : isLate ? "destructive" : "secondary"} className="text-xs">
                                {mySub.status === "graded" ? `${mySub.score} / ${hw.max_score}` : isLate ? "Дер" : "Фиристода"}
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-xs">Нафиристода</Badge>
                            )}
                          </div>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Мӯҳлат: {new Date(hw.due_date).toLocaleDateString("tg-TJ")}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── SYLLABUS ── */}
        <TabsContent value="syllabus">
          <Card>
            <CardHeader><CardTitle className="text-base">Силлабусҳо</CardTitle></CardHeader>
            <CardContent>
              {syllabi.length === 0 ? (
                <p className="text-sm text-muted-foreground italic py-4 text-center">Силлабус нест</p>
              ) : (
                <div className="space-y-3">
                  {(syllabi as any[]).map(s => (
                    <div key={s.id} className="p-3 rounded-md border flex items-center justify-between">
                      <div>
                        <p className="font-medium text-sm">{s.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {s.subject?.name_tg} • {s.teacher?.last_name} {s.teacher?.first_name}
                        </p>
                      </div>
                      <Badge className="text-xs bg-green-600">Тасдиқ шуд</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── CONTRACT ── */}
        <TabsContent value="contract">
          <Card>
            <CardHeader><CardTitle className="text-base">Шартномаи таҳсил</CardTitle></CardHeader>
            <CardContent>
              {!contract ? (
                <div className="py-8 text-center space-y-2">
                  <FileCheck className="h-10 w-10 mx-auto text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Шартнома ирсол нашудааст</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Ҳолат</span>
                    <Badge variant={contractStatusLabel[contract.status]?.variant ?? "secondary"}>
                      {contractStatusLabel[contract.status]?.label ?? contract.status}
                    </Badge>
                  </div>
                  <Separator />
                  <InfoRow label="Рақами шартнома" value={contract.contract_number} />
                  <InfoRow label="Санаи шартнома" value={contract.contract_date} />
                  <InfoRow label="Маблағ" value={contract.amount ? `${contract.amount} ${contract.currency}` : undefined} />

                  {contract.history && contract.history.length > 0 && (
                    <>
                      <Separator />
                      <p className="text-xs font-semibold text-muted-foreground uppercase">Таърихи ҳолат</p>
                      <div className="space-y-2">
                        {contract.history.map((h: any) => (
                          <div key={h.id} className="flex items-center gap-2 text-sm">
                            <Badge variant="outline" className="text-xs">{contractStatusLabel[h.from_status ?? ""]?.label ?? h.from_status ?? "—"}</Badge>
                            <span className="text-muted-foreground">→</span>
                            <Badge className="text-xs">{contractStatusLabel[h.to_status]?.label ?? h.to_status}</Badge>
                            <span className="text-xs text-muted-foreground ml-auto">
                              {new Date(h.created_at).toLocaleDateString("tg-TJ")}
                            </span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── NB ── */}
        {nbRecords.length > 0 && (
          <TabsContent value="nb">
            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2 text-red-600">
                <AlertTriangle className="h-4 w-4" />НБ — Нарасидан ба миёна
              </CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {nbRecords.map(nb => (
                    <div key={nb.id} className="p-3 rounded-md border border-red-200 bg-red-50 dark:bg-red-950 dark:border-red-800">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-medium text-sm">{nb.subject?.name_tg}</p>
                          <p className="text-xs text-muted-foreground">{nb.subject?.code}</p>
                        </div>
                        <div className="text-right text-sm">
                          <p className="text-red-700 dark:text-red-300 font-bold">{nb.absence_count} / {nb.total_lessons}</p>
                          <p className="text-xs text-muted-foreground">ғоибӣ</p>
                        </div>
                      </div>
                      {nb.nb_declared_at && (
                        <p className="text-xs text-muted-foreground mt-1">
                          НБ эълон: {new Date(nb.nb_declared_at).toLocaleDateString("tg-TJ")}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* ── DORM ── */}
        {dormApp && (
          <TabsContent value="dorm">
            <Card>
              <CardHeader><CardTitle className="text-base">Дархости хобгоҳ</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <InfoRow label="Ҳолат" value={dormApp.status} />
                <InfoRow label="Санаи дархост" value={dormApp.created_at ? new Date(dormApp.created_at).toLocaleDateString("tg-TJ") : undefined} />
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
