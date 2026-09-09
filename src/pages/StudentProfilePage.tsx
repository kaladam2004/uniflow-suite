import { useState } from "react";
import { useParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PersonDocuments } from "@/components/profile/PersonDocuments";
import { ProfileHero } from "@/components/profile360/Hero";
import { PrintView } from "@/components/profile360/PrintView";
import { exportProfilePdf } from "@/lib/exportProfilePdf";
import { AIInsightCard, type QuickInsight } from "@/components/profile360/AIInsightCard";
import { ActivityFeed } from "@/components/profile360/ActivityFeed";
import { useCuratorGroup } from "@/pages/curator/useCuratorGroup";
import { Panel, PillTabs, KpiTile, MiniStat, Chip, Timeline, EmptyBlock, LoadingBlock, MiniBar, type TimelineEntry, type AccentKey } from "@/components/profile360/primitives";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as ChartTooltip, ResponsiveContainer } from "recharts";
import {
  LayoutGrid, CalendarClock, TrendingUp, ShieldAlert, BookOpen, Wallet, FolderOpen, Activity,
  User, Mail, Phone, MapPin, Users2, UserCheck, Loader2, UserX, Home, FileCheck, ScrollText, Library, Edit2,
  IdCard, Fingerprint, Building2, GraduationCap, HeartHandshake, Cake,
} from "lucide-react";
import { toast } from "sonner";
import { initials } from "@/lib/utils";

const TABS = [
  { key: "overview",   label: "Обзор",              icon: LayoutGrid },
  { key: "family",     label: "Оила",                icon: Users2 },
  { key: "schedule",   label: "Ҷадвал",              icon: CalendarClock },
  { key: "results",    label: "Рейтинг ва натиҷа",   icon: TrendingUp },
  { key: "risk",       label: "Иштирок ва хатар",    icon: ShieldAlert },
  { key: "study",      label: "Таҳсил",              icon: BookOpen },
  { key: "finance",    label: "Молия ва хобгоҳ",     icon: Wallet },
  { key: "documents",  label: "Ҳуҷҷатҳо",             icon: FolderOpen },
  { key: "activity",   label: "Фаъолият",            icon: Activity },
];

const STATUS_MAP: Record<string, string> = { applicant: "Довталаб", active: "Фаъол", academic_leave: "Таътили академӣ", expelled: "Ихроҷ", graduated: "Хатмкарда", transferred: "Кӯчонда шуд" };
const EDU_LEVEL: Record<string, string> = { bachelor: "Бакалавр", specialist: "Мутахассис", master: "Магистр", phd: "PhD" };
const RISK_ACCENT: Record<string, AccentKey> = { low: "emerald", medium: "amber", high: "rose", critical: "rose" };
const RISK_LABEL: Record<string, string> = { low: "Паст", medium: "Миёна", high: "Баланд", critical: "Критикӣ" };
const ORDER_TYPE_LABEL: Record<string, string> = { admission: "Қабул", enroll: "Қабул", expulsion: "Хориҷкунӣ", expel: "Хориҷкунӣ", transfer: "Интиқол", academic_leave: "Таътили академӣ", graduation: "Хатм", reinstatement: "Барқарорсозӣ" };
const WEEKDAY_LABEL: Record<string, string> = { mon: "Душанбе", tue: "Сешанбе", wed: "Чоршанбе", thu: "Панҷшанбе", fri: "Ҷумъа", sat: "Шанбе" };
const SOCIAL_CATEGORY_LABEL: Record<string, string> = { half_orphan: "Ятими нопурра", orphan: "Ятим", disabled: "Маъюб" };
const PRIOR_INST_LABEL: Record<string, string> = { school: "Мактаби миёна", lyceum: "Литсей", college: "Коллеҷ", university: "Донишгоҳ" };
const LIFE_STATUS_LABEL: Record<string, string> = { alive: "Зинда", deceased: "Фавтида", unknown: "Номаълум" };
const STUDENT_DOC_LABEL: Record<string, string> = { passport: "Шиноснома", certificate: "Шаҳодатнома", photo: "Сурат", residence_certificate: "Маълумотнома аз ҷои зист", graduation_certificate: "Аттестат / диплом", health_form38: "Маълумотномаи тиббӣ (форма 38)" };
const DOC_STATUS_LABEL: Record<string, string> = { pending: "Дар интизори тасдиқ", verified: "Тасдиқшуда", rejected: "Радшуда" };
const NOT_SET = "Ворид карда нашудааст";

function InfoRows({ rows }: { rows: { label: string; value?: string | number | null }[] }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-1">
      {rows.map((r, i) => {
        const empty = r.value === null || r.value === undefined || r.value === "";
        return (
          <div key={i} className="flex items-start gap-2.5 py-2 border-b last:border-0" style={{ borderColor: "hsl(var(--border))" }}>
            <span className="text-[11.5px] w-40 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>{r.label}</span>
            <span className="text-[12.5px] font-semibold" style={{ color: empty ? "hsl(var(--muted-foreground))" : "hsl(var(--foreground))" }}>{empty ? NOT_SET : r.value}</span>
          </div>
        );
      })}
    </div>
  );
}


export default function StudentProfilePage() {
  const { studentId } = useParams<{ studentId?: string }>();
  const { user, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const isViewingOther = !!studentId;
  const canEdit = hasAnyRole(["super_admin"]);
  const [tab, setTab] = useState("overview");

  const { data: studentLookup, isLoading: lookupLoading } = useQuery({
    queryKey: ["s360-lookup", studentId],
    queryFn: async () => {
      const { data: byId } = await supabase.from("students").select("id, user_id").eq("id", studentId!).maybeSingle();
      if (byId) return byId;
      const { data: byUser } = await supabase.from("students").select("id, user_id").eq("user_id", studentId!).maybeSingle();
      return byUser;
    },
    enabled: isViewingOther,
  });

  const targetUserId = isViewingOther ? studentLookup?.user_id : user?.id;
  const targetStudentId = isViewingOther ? studentLookup?.id : null;

  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ["profile", targetUserId],
    queryFn: async () => { if (!targetUserId) return null; const { data } = await supabase.from("profiles").select("*").eq("user_id", targetUserId).single(); return data; },
    enabled: !!targetUserId,
  });

  const { data: student, isLoading: studentLoading } = useQuery({
    queryKey: ["s360-record", targetStudentId ?? targetUserId],
    queryFn: async () => {
      let q = supabase.from("students").select(`*, faculty:faculties(id, name_tg), group:groups(id, name, code), department:departments(id, name_tg)`);
      if (isViewingOther) { if (!targetStudentId) return null; q = q.eq("id", targetStudentId); }
      else q = q.eq("user_id", user!.id);
      const { data } = await q.maybeSingle();
      return data;
    },
    enabled: isViewingOther ? !!targetStudentId : !!user,
  });

  const sid = student?.id;
  // Same source of truth the curator RLS policies use (user_roles, via
  // curator_group_ids()) — NOT groups.curator_id, which is a separate,
  // unmaintained denormalized column that can drift out of sync with it.
  const { groupId: myCuratorGroupId } = useCuratorGroup();
  const isOwnCuratorGroup = !!myCuratorGroupId && myCuratorGroupId === student?.group_id;
  const canEditInfo = canEdit || isOwnCuratorGroup;
  const canEditDocuments = canEdit || isOwnCuratorGroup || hasAnyRole(["registrar"]);

  const { data: attendance = [] } = useQuery({
    queryKey: ["s360-attendance", sid],
    queryFn: async () => { const { data } = await supabase.from("attendance").select("status").eq("student_id", sid!); return data ?? []; },
    enabled: !!sid,
  });
  const { data: ratings = [] } = useQuery({
    queryKey: ["s360-ratings", sid],
    queryFn: async () => { const { data } = await supabase.from("ratings").select("*, subject:subjects(name_tg, code)").eq("student_id", sid!).order("created_at", { ascending: false }); return data ?? []; },
    enabled: !!sid,
  });
  const { data: results = [] } = useQuery({
    queryKey: ["s360-results", sid],
    queryFn: async () => { const { data } = await supabase.from("final_results").select("*, subject:subjects(name_tg, code), semester:semesters(type, academic_year:academic_years(name))").eq("student_id", sid!).order("created_at", { ascending: false }); return data ?? []; },
    enabled: !!sid,
  });
  const { data: resultsTrend = [] } = useQuery({
    queryKey: ["s360-trend", sid],
    queryFn: async () => {
      const { data: rows } = await supabase.from("final_results").select("final_score, semester_id, semester:semesters(type, start_date, academic_year:academic_years(name))").eq("student_id", sid!).not("final_score", "is", null);
      const bySem = new Map<string, { label: string; start: string; scores: number[] }>();
      (rows ?? []).forEach(r => {
        const sem = r.semester as unknown as { type: string; start_date: string; academic_year: { name: string } | null } | null;
        if (!sem) return;
        const key = r.semester_id;
        const label = `${WEEKDAY_LABEL[sem.type] ?? sem.type} ${(sem.academic_year?.name ?? "").slice(0, 9)}`;
        const bucket = bySem.get(key) ?? { label, start: sem.start_date, scores: [] };
        bucket.scores.push(Number(r.final_score));
        bySem.set(key, bucket);
      });
      return [...bySem.values()].sort((a, b) => a.start.localeCompare(b.start)).map(b => ({ label: b.label, avg: +(b.scores.reduce((s, x) => s + x, 0) / b.scores.length).toFixed(1) }));
    },
    enabled: !!sid,
  });
  const { data: exams = [] } = useQuery({
    queryKey: ["s360-exams", sid],
    queryFn: async () => { const { data } = await supabase.from("exam_results").select("*, exam:exams(exam_date, session, subject:subjects(name_tg, code))").eq("student_id", sid!).order("created_at", { ascending: false }); return data ?? []; },
    enabled: !!sid,
  });
  const { data: contract } = useQuery({
    queryKey: ["s360-contract", sid],
    queryFn: async () => { const { data } = await supabase.from("student_contracts").select("*, history:contract_status_history(*)").eq("student_id", sid!).order("created_at", { ascending: false }).limit(1).maybeSingle(); return data; },
    enabled: !!sid,
  });
  const { data: dormApp } = useQuery({
    queryKey: ["s360-dorm", sid],
    queryFn: async () => { const { data } = await supabase.from("dorm_applications").select("*").eq("student_id", sid!).order("created_at", { ascending: false }).limit(1).maybeSingle(); return data; },
    enabled: !!sid,
  });
  const { data: homework = [] } = useQuery({
    queryKey: ["s360-hw", student?.group_id],
    queryFn: async () => { if (!student?.group_id) return []; const { data } = await supabase.from("homework_assignments").select("*, subject:subjects(name_tg), submissions:homework_submissions(status, score, submitted_at)").eq("group_id", student.group_id).eq("status", "published").order("due_date", { ascending: false }).limit(10); return data ?? []; },
    enabled: !!student?.group_id,
  });
  const { data: schedule = [] } = useQuery({
    queryKey: ["s360-schedule", student?.group_id],
    queryFn: async () => { if (!student?.group_id) return []; const { data } = await supabase.from("schedule_lessons").select(`id, weekday, week_type, lesson_kind, subgroup, slot:time_slots(slot_number, start_time, end_time), subject:subjects(name_tg, code), classroom:classrooms(building, number), teacher:profiles!schedule_lessons_teacher_id_fkey(first_name, last_name), semester:semesters(number, academic_year:academic_years(name))`).eq("group_id", student.group_id).order("weekday"); return data ?? []; },
    enabled: !!student?.group_id,
  });
  const { data: syllabi = [] } = useQuery({
    queryKey: ["s360-syllabi", student?.group_id],
    queryFn: async () => { if (!student?.group_id) return []; const { data } = await supabase.from("syllabi").select("id, title, status, subject:subjects(name_tg), teacher:profiles!syllabi_teacher_id_fkey(first_name, last_name)").eq("group_id", student.group_id).eq("status", "approved").order("created_at", { ascending: false }); return data ?? []; },
    enabled: !!student?.group_id,
  });
  const { data: nbRecords = [] } = useQuery({
    queryKey: ["s360-nb", sid],
    queryFn: async () => { const { data } = await supabase.from("nb_records").select("*, subject:subjects(name_tg, code)").eq("student_id", sid!).eq("is_nb", true); return data ?? []; },
    enabled: !!sid,
  });
  const { data: riskScore } = useQuery({
    queryKey: ["s360-riskscore", sid],
    queryFn: async () => { const { data } = await supabase.from("risk_scores").select("*").eq("student_id", sid!).order("computed_at", { ascending: false }).limit(1).maybeSingle(); return data; },
    enabled: !!sid,
  });
  const { data: riskAlerts = [] } = useQuery({
    queryKey: ["s360-riskalerts", sid],
    queryFn: async () => { const { data } = await supabase.from("risk_alerts").select("*").eq("student_id", sid!).order("created_at", { ascending: false }); return data ?? []; },
    enabled: !!sid,
  });
  const { data: studentOrders = [] } = useQuery({
    queryKey: ["s360-orders", sid],
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data } = await (supabase as any).from("student_orders").select("*").eq("student_id", sid!).is("deleted_at", null).order("created_at", { ascending: false });
      return (data ?? []) as { id: string; type?: string; order_type?: string; status: string; order_date: string | null; created_at: string; reason: string | null }[];
    },
    enabled: !!sid,
  });
  const { data: curatorUserId } = useQuery({
    queryKey: ["s360-curator-uid", student?.group_id],
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    queryFn: async () => { const { data } = await (supabase as any).rpc("group_curator_user_id", { _group_id: student!.group_id }); return data as string | null; },
    enabled: !!student?.group_id,
  });
  const { data: curator } = useQuery({
    queryKey: ["s360-curator", curatorUserId],
    queryFn: async () => { const { data } = await supabase.from("profiles").select("user_id, first_name, last_name, email").eq("user_id", curatorUserId!).maybeSingle(); return data; },
    enabled: !!curatorUserId,
  });
  const { data: parents = [] } = useQuery({
    queryKey: ["s360-parents", sid],
    queryFn: async () => {
      const { data: links } = await supabase.from("parent_students").select("parent_id, is_primary").eq("student_id", sid!);
      const parentIds = (links ?? []).map(l => l.parent_id);
      if (parentIds.length === 0) return [];
      const { data: pps } = await supabase.from("parent_profiles").select("id, user_id, relation").in("id", parentIds);
      const userIds = (pps ?? []).map(p => p.user_id);
      const { data: profs } = await supabase.from("profiles").select("user_id, first_name, last_name, phone").in("user_id", userIds);
      const profMap = Object.fromEntries((profs ?? []).map(p => [p.user_id, p]));
      return (pps ?? []).map(p => ({ ...p, ...profMap[p.user_id] }));
    },
    enabled: !!sid,
  });
  const { data: classmatesCount = 0 } = useQuery({
    queryKey: ["s360-classmates", student?.group_id],
    queryFn: async () => { if (!student?.group_id) return 0; const { count } = await supabase.from("students").select("id", { count: "exact", head: true }).eq("group_id", student.group_id).is("deleted_at", null); return count ?? 0; },
    enabled: !!student?.group_id,
  });

  const { data: archiveRecord } = useQuery({
    queryKey: ["s360-archive", sid],
    queryFn: async () => {
      const { data } = await supabase.from("archive_records").select("*").eq("student_id", sid!).order("created_at", { ascending: false }).limit(1).maybeSingle();
      return data;
    },
    enabled: !!sid,
  });

  const { data: familyInfo, isLoading: familyLoading } = useQuery({
    queryKey: ["s360-family", sid],
    queryFn: async () => { const { data } = await supabase.from("student_family_info").select("*").eq("student_id", sid!).maybeSingle(); return data; },
    enabled: !!sid,
  });

  const { data: admissionDocs = [], isLoading: admissionDocsLoading } = useQuery({
    queryKey: ["s360-admission-docs", sid],
    queryFn: async () => { const { data } = await supabase.from("student_documents").select("*").eq("student_id", sid!).order("uploaded_at", { ascending: false }); return data ?? []; },
    enabled: !!sid,
  });

  const openStudentDoc = async (filePath: string) => {
    const { data, error } = await supabase.storage.from("student-documents").createSignedUrl(filePath, 120);
    if (error || !data?.signedUrl) { toast.error("Файлро кушода нашуд"); return; }
    window.open(data.signedUrl, "_blank", "noopener");
  };


  // ── edit (super_admin — safe contact fields only) ──
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ phone: "", address: "", notes: "" });
  const openEdit = () => { setEditForm({ phone: profile?.phone ?? "", address: student?.address ?? "", notes: student?.notes ?? "" }); setEditOpen(true); };
  const saveEdit = useMutation({
    mutationFn: async () => {
      if (!targetUserId || !sid) throw new Error("Маълумот нопурра");
      const [{ error: pErr }, { error: sErr }] = await Promise.all([
        supabase.from("profiles").update({ phone: editForm.phone || null }).eq("user_id", targetUserId),
        supabase.from("students").update({ address: editForm.address || null, notes: editForm.notes || null }).eq("id", sid),
      ]);
      if (pErr) throw pErr; if (sErr) throw sErr;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["profile", targetUserId] }); qc.invalidateQueries({ queryKey: ["s360-record", targetStudentId ?? targetUserId] }); toast.success("Навсозӣ шуд"); setEditOpen(false); },
    onError: (e: Error) => toast.error(e.message),
  });

  const loading = lookupLoading || profileLoading || studentLoading;
  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-56 w-full rounded-[32px]" />
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-[22px]" />)}</div>
      </div>
    );
  }
  if (!profile || (isViewingOther && !student)) {
    return <div className="flex flex-col items-center justify-center py-24 gap-3"><UserX className="h-12 w-12" style={{ color: "hsl(var(--muted-foreground))" }} /><p className="text-base font-semibold" style={{ color: "hsl(var(--foreground))" }}>Профил ёфт нашуд</p></div>;
  }

  const totalLessons = attendance.length;
  const presentCount = attendance.filter(a => a.status === "present").length;
  const attendancePct = totalLessons > 0 ? Math.round((presentCount / totalLessons) * 100) : 0;
  const avgScore = results.length ? (results.reduce((s, r) => s + (r.final_score ?? 0), 0) / results.length).toFixed(1) : "—";
  const activeRisk = riskAlerts.filter(r => !r.is_resolved).length;

  const timeline: TimelineEntry[] = [
    ...(student?.admission_year ? [{ id: "admission", date: String(student.admission_year), title: "Қабул ба донишгоҳ", subtitle: student.faculty?.name_tg, accent: "emerald" as const, badge: "Қабул" }] : []),
    ...studentOrders.map(o => {
      const type = o.type ?? o.order_type ?? "other";
      return { id: o.id, date: o.order_date ?? o.created_at?.slice(0, 10), title: ORDER_TYPE_LABEL[type] ?? type, subtitle: o.reason ?? undefined, accent: (type === "expulsion" || type === "expel" ? "rose" : "blue") as AccentKey, badge: o.status };
    }),
  ].sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  const insights: QuickInsight[] = [];
  if (attendancePct > 0) insights.push({ text: `Ҳузур дар дарсҳо: ${attendancePct}% (${presentCount}/${totalLessons}).`, tone: attendancePct >= 75 ? "good" : attendancePct >= 50 ? "warning" : "critical" });
  if (activeRisk > 0) insights.push({ text: `${activeRisk} ҳушдори хатари ҳалнашуда мавҷуд аст.`, tone: "critical" });
  if (nbRecords.length > 0) insights.push({ text: `НБ дар ${nbRecords.length} фан эълон шудааст.`, tone: "critical" });
  if (results.length > 0) insights.push({ text: `Балли миёна: ${avgScore} (аз рӯи натиҷаи ${results.length} фан).`, tone: Number(avgScore) >= 60 ? "good" : "critical" });
  if (contract && contract.status !== "verified") insights.push({ text: `Шартномаи таҳсил ҳанӯз тасдиқ нашудааст (${contract.status}).`, tone: "warning" });

  const aiPrompt = student ? [
    `Ту ёрдамчии таҳлилии таҳсилот ҳастӣ. Дар асоси рақамҳои зерин 2-3 ҷумлаи кӯтоҳи хулосавӣ бо забони тоҷикӣ бинавис (бе сарлавҳа, бе рӯйхат):`,
    `Курс: ${student.course}, гурӯҳ: ${student.group?.name ?? "—"}, ҳолат: ${STATUS_MAP[student.status] ?? student.status}`,
    `Балли миёна: ${avgScore}, GPA: ${student.gpa ?? "—"}`,
    `Ҳузур: ${attendancePct}%`,
    `Хатарҳои фаъол: ${activeRisk}, НБ: ${nbRecords.length} фан`,
  ].join("\n") : null;

  const fullName = `${profile.last_name ?? ""} ${profile.first_name ?? ""}`.trim();
  const headline = `${student?.faculty?.name_tg ?? ""}${student?.group?.name ? " · " + student.group.name : ""}${student?.course ? " · " + student.course + "-курс" : ""}`;
  const badgeTexts = [student?.status ? (STATUS_MAP[student.status] ?? student.status) : null, student?.education_level ? (EDU_LEVEL[student.education_level] ?? student.education_level) : null].filter(Boolean) as string[];

  const handleDownloadPdf = async () => {
    await exportProfilePdf({
      role: "student", photoUrl: profile.avatar_url, fullName, headline, idText: student?.student_id_number ?? profile.email ?? "",
      badges: badgeTexts, qrPayload: `SMARTUMS|STUDENT|${student?.student_id_number ?? fullName}`,
      infoRows: [
        { label: "Email", value: profile.email ?? "" }, { label: "Телефон", value: profile.phone ?? "" },
        { label: "Факултет", value: student?.faculty?.name_tg ?? "" }, { label: "Гурӯҳ", value: student?.group?.name ?? "" },
        { label: "GPA", value: student?.gpa?.toFixed(2) ?? "0.00" }, { label: "Ҳузур", value: `${attendancePct}%` },
      ],
      sections: [
        { title: "Натиҷаҳои ниҳоӣ", columns: [{ key: "subject", label: "Фан" }, { key: "score", label: "Балл" }, { key: "grade", label: "Баҳо" }], rows: results.map(r => ({ subject: r.subject?.name_tg ?? "—", score: r.final_score?.toFixed(1) ?? "—", grade: r.letter_grade ?? "—" })) },
        { title: "Таърихи академӣ", columns: [{ key: "date", label: "Сана" }, { key: "title", label: "Рӯйдод" }], rows: timeline.map(t => ({ date: t.date, title: t.title })) },
      ],
    });
  };

  return (
    <div className="space-y-5">
      <div className="no-print space-y-5">
      <ProfileHero
        gradientFrom="hsl(255 55% 16%)" gradientTo="hsl(265 65% 32%)"
        avatarUrl={profile.avatar_url} firstName={profile.first_name} lastName={profile.last_name} middleName={profile.middle_name}
        userId={targetUserId} canEdit={canEdit} canEditInfo={canEditInfo} onEditClick={openEdit} onDownloadPdf={handleDownloadPdf}
        onAvatarChange={() => qc.invalidateQueries({ queryKey: ["profile", targetUserId] })}
        subtitle={<>{student?.student_id_number && <span className="font-mono">{student.student_id_number}</span>} · {profile.email}</>}
        badges={<>
          {student?.status && <Chip accent={student.status === "active" ? "emerald" : "amber"}>{STATUS_MAP[student.status] ?? student.status}</Chip>}
          {student?.faculty && <Chip accent="blue">{student.faculty.name_tg}</Chip>}
          {student?.group && <Chip accent="violet">{student.group.name}</Chip>}
          {student?.course && <Chip accent="cyan">{student.course}-курс</Chip>}
          {student?.education_level && <Chip accent="slate">{EDU_LEVEL[student.education_level] ?? student.education_level}</Chip>}
        </>}
        kpis={<>
          <KpiTile label="GPA" value={student?.gpa?.toFixed(2) ?? "0.00"} accent={(student?.gpa ?? 0) >= 3 ? "emerald" : "rose"} icon={TrendingUp} />
          <KpiTile label="Қарзҳо" value={student?.total_credits ?? 0} accent="blue" icon={BookOpen} />
          <KpiTile label="Ҳузур" value={`${attendancePct}%`} accent={attendancePct >= 75 ? "emerald" : "amber"} icon={CalendarClock} />
          <KpiTile label="Хатар" value={activeRisk} accent={activeRisk > 0 ? "rose" : "emerald"} icon={ShieldAlert} />
        </>}
      />

      {archiveRecord && (
        <div className="flex items-start gap-4 p-5 rounded-2xl animate-in fade-in" style={{ background: "hsl(0 78% 52% / 0.1)", border: "1px solid hsl(0 78% 52% / 0.2)" }}>
          <div className="h-12 w-12 flex-shrink-0 flex items-center justify-center rounded-xl" style={{ background: "hsl(0 78% 52% / 0.15)" }}>
            <ShieldAlert className="h-6 w-6" style={{ color: "hsl(0 72% 44%)" }} />
          </div>
          <div className="flex-1">
            <h3 className="text-[16px] font-bold" style={{ color: "hsl(0 72% 44%)" }}>
              Донишҷӯ ба бойгонӣ гузаронида шудааст ({archiveRecord.archive_type === "expelled" ? "Ихроҷшуда" : archiveRecord.archive_type === "graduated" ? "Хатмкарда" : archiveRecord.archive_type})
            </h3>
            <p className="text-[14px] mt-1.5 font-medium leading-relaxed" style={{ color: "hsl(0 72% 44% / 0.9)" }}>
              <span className="font-bold">Сабаб:</span> {archiveRecord.notes || "Сабаб ё тафсилот ворид карда нашудааст."}
            </p>
            <p className="text-[12px] mt-2 font-mono font-semibold" style={{ color: "hsl(0 72% 44% / 0.7)" }}>
              Санаи бойгонӣ: {archiveRecord.archived_at ? archiveRecord.archived_at.slice(0, 10) : "—"}
            </p>
          </div>
        </div>
      )}

      <PillTabs items={TABS} active={tab} onChange={setTab} />

      {tab === "overview" && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <div className="xl:col-span-2 space-y-5">
            <Panel title="Маълумоти шахсӣ ва таҳсилотӣ" icon={User} accent="violet">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
                {[
                  { icon: Mail, label: "Email", value: profile.email },
                  { icon: Phone, label: "Телефон", value: profile.phone },
                  { icon: MapPin, label: "Суроға", value: student?.address },
                  { icon: User, label: "Шаҳрвандӣ", value: student?.citizenship },
                  { icon: User, label: "Ҷинс", value: student?.gender === "male" ? "Мард" : student?.gender === "female" ? "Зан" : null },
                  { icon: Cake, label: "Санаи таваллуд", value: student?.birth_date ? new Date(student.birth_date).toLocaleDateString("tg-TJ") : null },
                  { icon: IdCard, label: "Рақами шиноснома", value: student?.passport_number },
                  { icon: Fingerprint, label: "Рамзи шахсӣ (ПИН)", value: student?.pin },
                  { icon: Building2, label: "Кафедра", value: student?.department?.name_tg },
                  { icon: BookOpen, label: "Ихтисос", value: student?.specialty },
                  { icon: BookOpen, label: "Шакли таҳсил", value: student?.study_form },
                  { icon: BookOpen, label: "Соли қабул", value: student?.admission_year },
                  { icon: GraduationCap, label: "Соли хатми интизорӣ", value: student?.graduation_year },
                  { icon: Wallet, label: "Маблағгузорӣ", value: student?.funding_type === "budget" ? "Буҷет" : student?.funding_type === "contract" ? "Шартнома" : student?.funding_type },
                  { icon: HeartHandshake, label: "Категорияи иҷтимоӣ", value: student?.social_category && student.social_category !== "none" ? (SOCIAL_CATEGORY_LABEL[student.social_category] ?? student.social_category) : null },
                ].filter(r => r.value).map((r, i) => (
                  <div key={i} className="flex items-center gap-2.5 py-2 border-b last:border-0" style={{ borderColor: "hsl(var(--border))" }}>
                    <r.icon className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                    <span className="text-[11.5px] w-28 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>{r.label}</span>
                    <span className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{r.value}</span>
                  </div>
                ))}
              </div>
              {student?.notes && (
                <div className="mt-4 pt-4 border-t" style={{ borderColor: "hsl(var(--border))" }}>
                  <p className="text-[11.5px] mb-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>Қайдҳо</p>
                  <p className="text-[12.5px] whitespace-pre-wrap" style={{ color: "hsl(var(--foreground))" }}>{student.notes}</p>
                </div>
              )}
            </Panel>
            <Panel title="Таҳсилоти қаблӣ" icon={GraduationCap} accent="amber">
              <InfoRows rows={[
                { label: "Муассисаи қаблӣ", value: student?.previous_institution_name },
                { label: "Навъи муассиса", value: student?.previous_institution_type ? (PRIOR_INST_LABEL[student.previous_institution_type] ?? student.previous_institution_type) : null },
                { label: "Соли хатм", value: student?.previous_graduation_year },
                { label: "Дараҷаи таҳсилоти қаблӣ", value: student?.previous_education_level ? (EDU_LEVEL[student.previous_education_level] ?? student.previous_education_level) : null },
                { label: "Рақами аттестат/шаҳодатнома", value: student?.certificate_number },
              ]} />
            </Panel>
            <Panel title="Ҷои зист" icon={MapPin} accent="cyan">
              <InfoRows rows={[
                { label: "Кишвар", value: student?.residence_country },
                { label: "Вилоят", value: student?.residence_region },
                { label: "Ноҳия", value: student?.residence_district },
                { label: "Шаҳр / деҳа", value: student?.residence_city_village },
                { label: "Кӯча, хона", value: student?.address },
              ]} />
            </Panel>

            <Panel title="Таърихи академӣ" icon={ScrollText} accent="blue">
              <Timeline entries={timeline} />
            </Panel>
          </div>
          <div className="space-y-5">
            <AIInsightCard prompt={aiPrompt} insights={insights} gradientFrom="hsl(258 55% 30%)" gradientTo="hsl(280 55% 34%)" />
            <Panel title="Ашхоси алоқаманд" icon={Users2} accent="cyan">
              <div className="space-y-3">
                {curator && (
                  <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-xl flex items-center justify-center text-[10px] font-bold flex-shrink-0" style={{ background: "hsl(190 85% 48% / 0.12)", color: "hsl(190 75% 36%)" }}>{initials(curator.last_name, curator.first_name)}</div>
                    <div className="min-w-0"><p className="text-[12px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{curator.last_name} {curator.first_name}</p><p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Куратори гурӯҳ</p></div>
                  </div>
                )}
                {parents.map((p, i) => (
                  <div key={i} className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-xl flex items-center justify-center text-[10px] font-bold flex-shrink-0" style={{ background: "hsl(38 92% 55% / 0.12)", color: "hsl(32 85% 42%)" }}>{initials(p.last_name, p.first_name)}</div>
                    <div className="min-w-0"><p className="text-[12px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{p.last_name ?? ""} {p.first_name ?? ""}</p><p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{p.relation === "mother" ? "Модар" : p.relation === "father" ? "Падар" : "Сарпараст"}</p></div>
                  </div>
                ))}
                <div className="flex items-center gap-2.5 pt-2 border-t" style={{ borderColor: "hsl(var(--border))" }}>
                  <div className="h-8 w-8 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(var(--muted))" }}><Users2 className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} /></div>
                  <div><p className="text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{classmatesCount} ҳамгурӯҳӣ</p><p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{student?.group?.name}</p></div>
                </div>
                {!curator && parents.length === 0 && <EmptyBlock text="Маълумот нест" />}
              </div>
            </Panel>
          </div>
        </div>
      )}

      {tab === "family" && (
        <div className="space-y-5">
          {familyLoading ? <LoadingBlock /> : !familyInfo ? (
            <Panel title="Маълумоти оила" icon={Users2} accent="amber"><EmptyBlock text="Маълумоти оила ворид карда нашудааст" /></Panel>
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <Panel title="Падар" icon={User} accent="blue">
                  <InfoRows rows={[
                    { label: "Ному насаб", value: familyInfo.father_full_name },
                    { label: "Телефон", value: familyInfo.father_phone },
                    { label: "Касб", value: familyInfo.father_occupation },
                    { label: "Ҷои кор", value: familyInfo.father_workplace },
                    { label: "Ҳолат", value: familyInfo.father_status ? (LIFE_STATUS_LABEL[familyInfo.father_status] ?? familyInfo.father_status) : null },
                  ]} />
                </Panel>
                <Panel title="Модар" icon={User} accent="violet">
                  <InfoRows rows={[
                    { label: "Ному насаб", value: familyInfo.mother_full_name },
                    { label: "Телефон", value: familyInfo.mother_phone },
                    { label: "Касб", value: familyInfo.mother_occupation },
                    { label: "Ҷои кор", value: familyInfo.mother_workplace },
                    { label: "Ҳолат", value: familyInfo.mother_status ? (LIFE_STATUS_LABEL[familyInfo.mother_status] ?? familyInfo.mother_status) : null },
                  ]} />
                </Panel>
              </div>
              <Panel title="Маълумоти умумии оила" icon={HeartHandshake} accent="emerald">
                <InfoRows rows={[
                  { label: "Шумораи аъзои оила", value: familyInfo.family_size },
                  { label: "Фарзанди чандум", value: familyInfo.birth_order },
                  { label: "Вазъи оила", value: familyInfo.family_status },
                ]} />
              </Panel>
            </>
          )}
        </div>
      )}



      {tab === "schedule" && (
        <Panel title={schedule.length > 0 && (schedule[0] as any).semester ? `Ҷадвали дарсӣ (${(schedule[0] as any).semester.academic_year?.name}, семестри ${(schedule[0] as any).semester.number})` : "Ҷадвали дарсӣ"} icon={CalendarClock} accent="violet">
          {schedule.length === 0 ? <EmptyBlock text="Ҷадвал нест" /> : (
            <div className="space-y-4">
              {["mon", "tue", "wed", "thu", "fri", "sat"].map(day => {
                const dayLessons = schedule.filter(l => l.weekday === day);
                if (!dayLessons.length) return null;
                return (
                  <div key={day}>
                    <p className="text-[11px] font-black uppercase mb-2" style={{ color: "hsl(var(--muted-foreground))" }}>{WEEKDAY_LABEL[day] ?? day}</p>
                    <div className="space-y-2">
                      {dayLessons.sort((a, b) => (a.slot?.slot_number ?? 0) - (b.slot?.slot_number ?? 0)).map(l => (
                        <div key={l.id} className="flex items-center gap-3 p-3 rounded-2xl" style={{ border: "1px solid hsl(var(--border))" }}>
                          <div className="text-center w-14 flex-shrink-0"><p className="text-[11.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{l.slot?.start_time?.slice(0, 5)}</p><p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{l.slot?.end_time?.slice(0, 5)}</p></div>
                          <div className="flex-1 min-w-0"><p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{l.subject?.name_tg}</p><p className="text-[11px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{l.teacher?.last_name} {l.teacher?.first_name}{l.classroom && ` · ${l.classroom.building}-${l.classroom.number}`}</p></div>
                          <Chip accent="violet">{l.lesson_kind}</Chip>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      )}

      {tab === "results" && (
        <div className="space-y-5">
          {resultsTrend.length >= 2 && (
            <Panel title="Тамоюли балл аз рӯи семестрҳо" icon={TrendingUp} accent="blue">
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={resultsTrend} margin={{ left: -12, right: 16, top: 8, bottom: 4 }}>
                  <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 3" />
                  <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <ChartTooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12, fontSize: 12 }} formatter={(v: number) => [`${v}`, "Балли миёна"]} />
                  <Line type="monotone" dataKey="avg" stroke="hsl(258 90% 66%)" strokeWidth={2} dot={{ r: 4, fill: "hsl(258 90% 66%)" }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </Panel>
          )}
          <Panel title="Рейтинги семестрӣ" icon={TrendingUp} accent="cyan">
            {ratings.length === 0 ? <EmptyBlock text="Рейтинг ворид нашудааст" /> : (
              <div className="overflow-x-auto"><table className="w-full text-[12.5px]">
                <thead><tr style={{ borderBottom: "1px solid hsl(var(--border))" }}>{["Фан", "R1", "R2"].map((h, i) => <th key={i} className="text-left py-2 text-[10.5px] uppercase" style={{ color: "hsl(var(--muted-foreground))" }}>{h}</th>)}</tr></thead>
                <tbody>{Object.entries(ratings.reduce<Record<string, { name: string; R1?: number; R2?: number }>>((acc, r) => { const key = r.subject_id; if (!acc[key]) acc[key] = { name: r.subject?.name_tg ?? r.subject_id }; acc[key][r.kind as "R1" | "R2"] = r.score; return acc; }, {})).map(([id, row]) => (
                  <tr key={id} style={{ borderBottom: "1px solid hsl(var(--border))" }}><td className="py-2 font-semibold" style={{ color: "hsl(var(--foreground))" }}>{row.name}</td>
                    <td className="py-2">{row.R1 != null ? <Chip accent={row.R1 >= 60 ? "emerald" : "rose"}>{row.R1}</Chip> : "—"}</td>
                    <td className="py-2">{row.R2 != null ? <Chip accent={row.R2 >= 60 ? "emerald" : "rose"}>{row.R2}</Chip> : "—"}</td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
          </Panel>
          <Panel title="Натиҷаҳои ниҳоӣ" icon={ScrollText} accent="emerald" actions={<span className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Миёна: <b style={{ color: "hsl(var(--foreground))" }}>{avgScore}</b></span>}>
            {results.length === 0 ? <EmptyBlock text="Натиҷа нест" /> : (
              <div className="overflow-x-auto"><table className="w-full text-[12.5px]">
                <thead><tr style={{ borderBottom: "1px solid hsl(var(--border))" }}>{["Фан", "Ниҳоӣ", "Баҳо", "Ҳолат"].map((h, i) => <th key={i} className="text-left py-2 text-[10.5px] uppercase" style={{ color: "hsl(var(--muted-foreground))" }}>{h}</th>)}</tr></thead>
                <tbody>{results.map(r => (
                  <tr key={r.id} style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                    <td className="py-2 font-semibold" style={{ color: "hsl(var(--foreground))" }}>{r.subject?.name_tg}</td>
                    <td className="py-2 font-bold" style={{ color: "hsl(var(--foreground))" }}>{r.final_score?.toFixed(1) ?? "—"}</td>
                    <td className="py-2">{r.letter_grade ?? "—"}</td>
                    <td className="py-2">{r.is_passed == null ? <Chip>Интизор</Chip> : r.is_passed ? <Chip accent="emerald">Гузашт</Chip> : <Chip accent="rose">Нагузашт</Chip>}</td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
          </Panel>
          <Panel title="Имтиҳонҳо" icon={FileCheck} accent="amber">
            {exams.length === 0 ? <EmptyBlock text="Имтиҳон нест" /> : (
              <div className="space-y-2">{exams.map(er => (
                <div key={er.id} className="flex items-center justify-between p-3 rounded-2xl" style={{ background: "hsl(var(--muted)/0.5)" }}>
                  <div><p className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{er.exam?.subject?.name_tg}</p><p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{er.exam?.session} · {er.exam?.exam_date ? new Date(er.exam.exam_date).toLocaleDateString("tg-TJ") : "—"}</p></div>
                  {er.is_absent ? <Chip accent="rose">Ғоиб</Chip> : er.score != null ? <span className="text-[16px] font-black" style={{ color: "hsl(var(--foreground))" }}>{er.score}</span> : <Chip>Интизор</Chip>}
                </div>
              ))}</div>
            )}
          </Panel>
        </div>
      )}

      {tab === "risk" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <MiniStat label="Ҳузур" value={`${attendancePct}%`} accent={attendancePct >= 75 ? "emerald" : "rose"} icon={CalendarClock} />
            <MiniStat label="Ҳозир" value={presentCount} accent="emerald" icon={UserCheck} />
            <MiniStat label="Ғоиб" value={attendance.filter(a => a.status === "absent").length} accent="rose" icon={ShieldAlert} />
            <MiniStat label="Дер" value={attendance.filter(a => a.status === "late").length} accent="amber" icon={CalendarClock} />
          </div>
          <Panel title="Балли хатари ҷорӣ" icon={ShieldAlert} accent={riskScore ? (RISK_ACCENT[riskScore.risk_level] ?? "slate") : "slate"}>
            {!riskScore ? <EmptyBlock text="Барои семестри ҷорӣ ҳанӯз ҳисоб нашудааст" /> : (
              <>
                <div className="flex items-center gap-4 mb-3">
                  <span className="text-[28px] font-black" style={{ color: "hsl(var(--foreground))" }}>{riskScore.composite_score}</span>
                  <Chip accent={RISK_ACCENT[riskScore.risk_level] ?? "slate"}>{RISK_LABEL[riskScore.risk_level] ?? riskScore.risk_level}</Chip>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {[{ l: "Ҳузур", v: riskScore.attendance_score }, { l: "Рейтинг", v: riskScore.rating_score }, { l: "Имтиҳон", v: riskScore.exam_score_val }].map((x, i) => (
                    <div key={i}><p className="text-[10.5px] mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>{x.l}</p><MiniBar pct={x.v} accent={x.v >= 60 ? "emerald" : "rose"} /></div>
                  ))}
                </div>
              </>
            )}
          </Panel>
          {nbRecords.length > 0 && (
            <Panel title={`НБ эълоншуда (${nbRecords.length} фан)`} icon={ShieldAlert} accent="rose">
              <div className="space-y-2">{nbRecords.map(nb => (
                <div key={nb.id} className="flex items-center justify-between p-3 rounded-2xl" style={{ background: "hsl(0 84% 60% / 0.06)" }}>
                  <span className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{nb.subject?.name_tg}</span>
                  <span className="text-[11.5px] font-bold" style={{ color: "hsl(0 84% 60%)" }}>{nb.absence_count}/{nb.total_lessons} ғоибӣ</span>
                </div>
              ))}</div>
            </Panel>
          )}
          <Panel title="Ҳушдорҳои хатар" icon={ShieldAlert} accent="amber">
            {riskAlerts.length === 0 ? <EmptyBlock text="Ҳушдор нест" /> : (
              <div className="space-y-2">{riskAlerts.map(a => (
                <div key={a.id} className="flex items-center justify-between p-3 rounded-2xl" style={{ background: "hsl(var(--muted)/0.5)" }}>
                  <div><p className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{a.reason}</p><p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{new Date(a.created_at).toLocaleDateString("tg-TJ")}</p></div>
                  <Chip accent={a.is_resolved ? "emerald" : RISK_ACCENT[a.risk_level] ?? "amber"}>{a.is_resolved ? "Ҳал шуд" : RISK_LABEL[a.risk_level] ?? a.risk_level}</Chip>
                </div>
              ))}</div>
            )}
          </Panel>
        </div>
      )}

      {tab === "study" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Panel title="Вазифаҳои хонагӣ" icon={BookOpen} accent="blue">
            {homework.length === 0 ? <EmptyBlock text="Вазифа нест" /> : (
              <div className="space-y-2">{homework.map(hw => {
                const mySub = hw.submissions?.[0];
                return (
                  <div key={hw.id} className="p-3 rounded-2xl" style={{ background: "hsl(var(--muted)/0.5)" }}>
                    <div className="flex items-start justify-between gap-2">
                      <div><p className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{hw.title}</p><p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{hw.subject?.name_tg}</p></div>
                      {mySub ? <Chip accent={mySub.status === "graded" ? "emerald" : "amber"}>{mySub.status === "graded" ? `${mySub.score}/${hw.max_score}` : "Фиристода"}</Chip> : <Chip accent="rose">Нафиристода</Chip>}
                    </div>
                  </div>
                );
              })}</div>
            )}
          </Panel>
          <Panel title="Силлабусҳо" icon={Library} accent="cyan">
            {syllabi.length === 0 ? <EmptyBlock text="Силлабус нест" /> : (
              <div className="space-y-2">{syllabi.map(s => (
                <div key={s.id} className="flex items-center justify-between p-3 rounded-2xl" style={{ background: "hsl(var(--muted)/0.5)" }}>
                  <div><p className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{s.title}</p><p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.subject?.name_tg} · {s.teacher?.last_name} {s.teacher?.first_name}</p></div>
                </div>
              ))}</div>
            )}
          </Panel>
        </div>
      )}

      {tab === "finance" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Panel title="Шартномаи таҳсил" icon={FileCheck} accent="emerald">
            {!contract ? <EmptyBlock text="Шартнома ирсол нашудааст" /> : (
              <div className="space-y-3">
                <div className="flex items-center justify-between"><span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳолат</span><Chip accent={contract.status === "verified" ? "emerald" : contract.status === "rejected" ? "rose" : "amber"}>{contract.status}</Chip></div>
                {contract.contract_number && <div className="flex items-center justify-between text-[12.5px]"><span style={{ color: "hsl(var(--muted-foreground))" }}>Рақам</span><span className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>{contract.contract_number}</span></div>}
                {contract.amount && <div className="flex items-center justify-between text-[12.5px]"><span style={{ color: "hsl(var(--muted-foreground))" }}>Маблағ</span><span className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>{contract.amount} {contract.currency}</span></div>}
              </div>
            )}
          </Panel>
          <Panel title="Хобгоҳ" icon={Home} accent="violet">
            {!dormApp ? <EmptyBlock text="Дархост нест" /> : (
              <div className="space-y-3">
                <div className="flex items-center justify-between"><span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳолат</span><Chip accent="blue">{dormApp.status}</Chip></div>
                <div className="flex items-center justify-between text-[12.5px]"><span style={{ color: "hsl(var(--muted-foreground))" }}>Сана</span><span className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>{dormApp.created_at ? new Date(dormApp.created_at).toLocaleDateString("tg-TJ") : "—"}</span></div>
              </div>
            )}
          </Panel>
        </div>
      )}

      {tab === "documents" && (
        <div className="space-y-5">
          <Panel title="Ҳуҷҷатҳои умумӣ" icon={FolderOpen} accent="slate">
            {targetUserId && <PersonDocuments userId={targetUserId} canEdit={canEditDocuments || !isViewingOther} />}
          </Panel>
          <Panel title="Ҳуҷҷатҳои қабул" icon={FileCheck} accent="emerald">
            {admissionDocsLoading ? <LoadingBlock /> : admissionDocs.length === 0 ? <EmptyBlock text="Ҳуҷҷатҳои қабул ворид карда нашудааст" /> : (
              <div className="space-y-2">
                {admissionDocs.map(d => (
                  <div key={d.id} className="flex items-center gap-3 p-3 rounded-2xl" style={{ border: "1px solid hsl(var(--border))" }}>
                    <div className="flex-1 min-w-0">
                      <p className="text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{STUDENT_DOC_LABEL[d.doc_type] ?? d.doc_type}</p>
                      <p className="text-[11px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {d.original_filename ?? "—"}{d.uploaded_at ? ` · ${new Date(d.uploaded_at).toLocaleDateString("tg-TJ")}` : ""}
                      </p>
                      {d.notes && <p className="text-[11px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{d.notes}</p>}
                    </div>
                    <Chip accent={d.status === "verified" ? "emerald" : d.status === "rejected" ? "rose" : "amber"}>{DOC_STATUS_LABEL[d.status] ?? d.status}</Chip>
                    {d.file_path && <Button size="sm" variant="outline" onClick={() => openStudentDoc(d.file_path)}>Кушодан</Button>}
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}


      {tab === "activity" && (
        <Panel title="Фаъолияти охирин" icon={Activity} accent="rose">
          {targetUserId && <ActivityFeed actorId={targetUserId} />}
        </Panel>
      )}
      </div>

      <PrintView
        role="student" photoUrl={profile.avatar_url} firstName={profile.first_name} lastName={profile.last_name}
        headline={headline} idText={student?.student_id_number ?? profile.email ?? ""} badges={badgeTexts}
        qrPayload={`SMARTUMS|STUDENT|${student?.student_id_number ?? fullName}`}
        infoRows={[
          { label: "Email", value: profile.email ?? "" }, { label: "Телефон", value: profile.phone ?? "" },
          { label: "Факултет", value: student?.faculty?.name_tg ?? "" }, { label: "Гурӯҳ", value: student?.group?.name ?? "" },
          { label: "GPA", value: student?.gpa?.toFixed(2) ?? "0.00" }, { label: "Ҳузур", value: `${attendancePct}%` },
        ]}
        sections={[
          { title: "Натиҷаҳои ниҳоӣ", columns: [{ key: "subject", label: "Фан" }, { key: "score", label: "Балл" }, { key: "grade", label: "Баҳо" }], rows: results.map(r => ({ subject: r.subject?.name_tg ?? "—", score: r.final_score?.toFixed(1) ?? "—", grade: r.letter_grade ?? "—" })) },
          { title: "Таърихи академӣ", columns: [{ key: "date", label: "Сана" }, { key: "title", label: "Рӯйдод" }], rows: timeline.map(t => ({ date: t.date, title: t.title })) },
        ]}
      />

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="rounded-2xl">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Edit2 className="h-4 w-4" />Таҳрири маълумоти тамос</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">Телефон</Label><Input className="h-9 mt-1" value={editForm.phone} onChange={e => setEditForm(p => ({ ...p, phone: e.target.value }))} /></div>
            <div><Label className="text-xs">Суроға</Label><Input className="h-9 mt-1" value={editForm.address} onChange={e => setEditForm(p => ({ ...p, address: e.target.value }))} /></div>
            <div><Label className="text-xs">Қайдҳо</Label><Textarea className="mt-1" rows={3} value={editForm.notes} onChange={e => setEditForm(p => ({ ...p, notes: e.target.value }))} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setEditOpen(false)}>Бекор</Button>
            <Button disabled={saveEdit.isPending} onClick={() => saveEdit.mutate()}>{saveEdit.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Захира"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
