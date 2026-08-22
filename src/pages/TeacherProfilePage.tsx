import { useState } from "react";
import { useParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PersonDocuments } from "@/components/profile/PersonDocuments";
import { ProfileHero } from "@/components/profile360/Hero";
import { PrintView, type PrintSection } from "@/components/profile360/PrintView";
import { AIInsightCard, type QuickInsight } from "@/components/profile360/AIInsightCard";
import { ActivityFeed } from "@/components/profile360/ActivityFeed";
import { Panel, PillTabs, KpiTile, MiniStat, Chip, Timeline, EmptyBlock, LoadingBlock, RingGauge, HBar, type TimelineEntry } from "@/components/profile360/primitives";
import { exportProfilePdf } from "@/lib/exportProfilePdf";
import {
  LayoutGrid, Briefcase, CalendarClock, GraduationCap, FlaskConical, FolderOpen, Activity, User,
  Plus, Trash2, Loader2, UserX, Mail, Phone, Building2, Award, BookOpen, Users2, Link2, Edit2, Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/confirmDialog";
import { initials } from "@/lib/utils";

const WEEKDAY_LABEL: Record<string, string> = { mon: "Душанбе", tue: "Сешанбе", wed: "Чоршанбе", thu: "Панҷшанбе", fri: "Ҷумъа", sat: "Шанбе", sun: "Якшанбе" };
const WEEKDAY_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const DEGREE_LABEL: Record<string, string> = { none: "Надорад", bachelor: "Бакалавр", specialist: "Мутахассис", master: "Магистр", phd: "Номзади илм / PhD", professor: "Профессор" };

const TABS = [
  { key: "workspace", label: "Кабинети корӣ", icon: LayoutGrid },
  { key: "workload",  label: "Сарборӣ",       icon: Briefcase },
  { key: "schedule",  label: "Ҷадвал",        icon: CalendarClock },
  { key: "profile",   label: "Профил",        icon: User },
  { key: "career",    label: "Таҷриба",       icon: GraduationCap },
  { key: "research",  label: "Илм",           icon: FlaskConical },
  { key: "documents", label: "Ҳуҷҷатҳо",      icon: FolderOpen },
  { key: "activity",  label: "Фаъолият",      icon: Activity },
];

interface WorkloadRow { id: string; lecture_hours: number; seminar_hours: number; lab_hours: number; subject: { id: string; name_tg: string; code: string } | null; group: { name: string } | null }
interface ScheduleRow { id: string; weekday: string; lesson_kind: string; subgroup: number | null; slot: { start_time: string; end_time: string } | null; subject: { name_tg: string } | null; group: { name: string } | null; classroom: { building: string; number: string } | null }
interface Colleague { user_id: string; first_name: string | null; last_name: string | null; position: string | null }

export default function TeacherProfilePage() {
  const { teacherId: paramId } = useParams();
  const { user, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const targetId = paramId || user?.id;
  const isOwner = user?.id === targetId;
  const canEdit = isOwner || hasAnyRole(["super_admin"]);

  const [tab, setTab] = useState("workspace");

  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ["profile", targetId],
    queryFn: async () => { const { data } = await supabase.from("profiles").select("*").eq("user_id", targetId!).single(); return data; },
    enabled: !!targetId,
  });

  const { data: tp, isLoading: tpLoading } = useQuery({
    queryKey: ["teacher-profile", targetId],
    queryFn: async () => {
      const { data } = await supabase.from("teacher_profiles").select("*, faculty:faculties(id, name_tg), department:departments(id, name_tg)").eq("user_id", targetId!).maybeSingle();
      return data;
    },
    enabled: !!targetId,
  });

  const { data: currentSemesterId } = useQuery({
    queryKey: ["current-semester-id"],
    queryFn: async () => { const { data } = await supabase.from("semesters").select("id").eq("is_current", true).maybeSingle(); return data?.id ?? null; },
  });

  const { data: workload = [], isLoading: workloadLoading } = useQuery({
    queryKey: ["t360-workload", targetId, currentSemesterId],
    queryFn: async () => {
      let q = supabase.from("teacher_loads").select("id, lecture_hours, seminar_hours, lab_hours, subject:subjects(id, name_tg, code), group:groups(name)").eq("teacher_id", targetId!);
      if (currentSemesterId) q = q.eq("semester_id", currentSemesterId);
      const { data } = await q;
      return (data ?? []) as unknown as WorkloadRow[];
    },
    enabled: !!targetId && currentSemesterId !== undefined,
  });

  const { data: schedule = [], isLoading: scheduleLoading } = useQuery({
    queryKey: ["t360-schedule", targetId, currentSemesterId],
    queryFn: async () => {
      let q = supabase.from("schedule_lessons").select("id, weekday, lesson_kind, subgroup, slot:time_slots(start_time, end_time), subject:subjects(name_tg), group:groups(name), classroom:classrooms(building, number)").eq("teacher_id", targetId!);
      if (currentSemesterId) q = q.eq("semester_id", currentSemesterId);
      const { data } = await q;
      return (data ?? []) as unknown as ScheduleRow[];
    },
    enabled: !!targetId && currentSemesterId !== undefined,
  });

  const { data: analytics } = useQuery({
    queryKey: ["t360-analytics", targetId, currentSemesterId, workload.map(w => w.subject?.id).join(",")],
    queryFn: async () => {
      const subjectIds = [...new Set(workload.map(w => w.subject?.id).filter(Boolean))] as string[];
      if (subjectIds.length === 0 || !currentSemesterId) return { avg: null, passRate: null, total: 0 };
      const { data } = await supabase.from("final_results").select("final_score, is_passed").in("subject_id", subjectIds).eq("semester_id", currentSemesterId).not("final_score", "is", null);
      const rows = data ?? [];
      if (rows.length === 0) return { avg: null, passRate: null, total: 0 };
      const avg = rows.reduce((s, r) => s + Number(r.final_score), 0) / rows.length;
      const passRate = Math.round((rows.filter(r => r.is_passed).length / rows.length) * 100);
      return { avg: +avg.toFixed(1), passRate, total: rows.length };
    },
    enabled: workload.length >= 0 && currentSemesterId !== undefined,
  });

  const { data: educations = [] } = useQuery({
    queryKey: ["t360-edu", tp?.id],
    queryFn: async () => { const { data } = await supabase.from("teacher_educations").select("*").eq("teacher_id", tp!.id).order("start_year", { ascending: false }); return data ?? []; },
    enabled: !!tp?.id,
  });
  const { data: experiences = [] } = useQuery({
    queryKey: ["t360-exp", tp?.id],
    queryFn: async () => { const { data } = await supabase.from("teacher_experiences").select("*").eq("teacher_id", tp!.id).order("start_date", { ascending: false }); return data ?? []; },
    enabled: !!tp?.id,
  });
  const { data: publications = [] } = useQuery({
    queryKey: ["t360-pub", tp?.id],
    queryFn: async () => { const { data } = await supabase.from("teacher_publications").select("*").eq("teacher_id", tp!.id).order("year", { ascending: false }); return data ?? []; },
    enabled: !!tp?.id,
  });
  const { data: awards = [] } = useQuery({
    queryKey: ["t360-awards", tp?.id],
    queryFn: async () => { const { data } = await supabase.from("teacher_awards").select("*").eq("teacher_id", tp!.id); return data ?? []; },
    enabled: !!tp?.id,
  });
  const { data: projects = [] } = useQuery({
    queryKey: ["t360-projects", tp?.id],
    queryFn: async () => { const { data } = await supabase.from("teacher_projects").select("*").eq("teacher_id", tp!.id).order("start_date", { ascending: false }); return data ?? []; },
    enabled: !!tp?.id,
  });
  const { data: skills = [] } = useQuery({
    queryKey: ["t360-skills", tp?.id],
    queryFn: async () => { const { data } = await supabase.from("teacher_skills").select("*").eq("teacher_id", tp!.id); return data ?? []; },
    enabled: !!tp?.id,
  });
  const { data: languages = [] } = useQuery({
    queryKey: ["t360-langs", tp?.id],
    queryFn: async () => { const { data } = await supabase.from("teacher_languages").select("*").eq("teacher_id", tp!.id); return data ?? []; },
    enabled: !!tp?.id,
  });
  const { data: links = [] } = useQuery({
    queryKey: ["t360-links", tp?.id],
    queryFn: async () => { const { data } = await supabase.from("teacher_links").select("*").eq("teacher_id", tp!.id); return data ?? []; },
    enabled: !!tp?.id,
  });

  const { data: colleagues = [] } = useQuery({
    queryKey: ["t360-colleagues", tp?.department?.id, targetId],
    queryFn: async () => {
      if (!tp?.department?.id) return [];
      const { data: roles } = await supabase.from("user_roles").select("user_id").eq("department_id", tp.department.id).eq("role", "teacher").is("revoked_at", null).neq("user_id", targetId!);
      const ids = [...new Set((roles ?? []).map(r => r.user_id))].slice(0, 8);
      if (ids.length === 0) return [];
      const [{ data: profs }, { data: tps }] = await Promise.all([
        supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", ids),
        supabase.from("teacher_profiles").select("user_id, position").in("user_id", ids),
      ]);
      const posMap = Object.fromEntries((tps ?? []).map(t => [t.user_id, t.position]));
      return (profs ?? []).map(p => ({ ...p, position: posMap[p.user_id] ?? null })) as Colleague[];
    },
    enabled: !!tp?.department?.id,
  });

  // ── dialogs ──
  const [eduDialog, setEduDialog] = useState(false);
  const [expDialog, setExpDialog] = useState(false);
  const [pubDialog, setPubDialog] = useState(false);
  const [awardDialog, setAwardDialog] = useState(false);
  const [projDialog, setProjDialog] = useState(false);
  const [skillDialog, setSkillDialog] = useState(false);
  const [langDialog, setLangDialog] = useState(false);
  const [linkDialog, setLinkDialog] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const [eduForm, setEduForm] = useState({ institution: "", degree: "", field: "", start_year: "", end_year: "" });
  const [expForm, setExpForm] = useState({ organization: "", position: "", start_date: "", end_date: "", description: "" });
  const [pubForm, setPubForm] = useState({ title: "", journal: "", year: "", doi: "" });
  const [awardForm, setAwardForm] = useState({ title: "", issuer: "", year: "", description: "" });
  const [projForm, setProjForm] = useState({ title: "", role: "", start_date: "", end_date: "", description: "" });
  const [skillForm, setSkillForm] = useState({ skill: "", level: "intermediate" });
  const [langForm, setLangForm] = useState({ language: "", proficiency: "B2" });
  const [linkForm, setLinkForm] = useState({ platform: "linkedin", url: "" });
  const [editForm, setEditForm] = useState({ phone: "", position: "", specialization: "" });

  const openEdit = () => { setEditForm({ phone: profile?.phone ?? "", position: tp?.position ?? "", specialization: tp?.specialization ?? "" }); setEditOpen(true); };
  const saveEdit = useMutation({
    mutationFn: async () => {
      if (!targetId) throw new Error("Маълумот нопурра");
      const { error: pErr } = await supabase.from("profiles").update({ phone: editForm.phone || null }).eq("user_id", targetId);
      if (pErr) throw pErr;
      if (tp?.id) {
        const { error: tErr } = await supabase.from("teacher_profiles").update({ position: editForm.position || null, specialization: editForm.specialization || null }).eq("id", tp.id);
        if (tErr) throw tErr;
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["profile", targetId] }); qc.invalidateQueries({ queryKey: ["teacher-profile", targetId] }); toast.success("Навсозӣ шуд"); setEditOpen(false); },
    onError: (e: Error) => toast.error(e.message),
  });

  const addRowConfig = (table: string, invalidateKey: string) => ({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mutationFn: async (payload: Record<string, unknown>) => { const { error } = await (supabase as any).from(table).insert({ ...payload, teacher_id: tp!.id }); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: [invalidateKey, tp?.id] }); toast.success("Захира шуд"); },
    onError: (e: Error) => toast.error(e.message),
  });
  const delRowConfig = (table: string, invalidateKey: string) => ({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mutationFn: async (id: string) => { const { error } = await (supabase as any).from(table).delete().eq("id", id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: [invalidateKey, tp?.id] }),
  });

  const addEdu = useMutation(addRowConfig("teacher_educations", "t360-edu"));
  const delEdu = useMutation(delRowConfig("teacher_educations", "t360-edu"));
  const addExp = useMutation(addRowConfig("teacher_experiences", "t360-exp"));
  const delExp = useMutation(delRowConfig("teacher_experiences", "t360-exp"));
  const addPub = useMutation(addRowConfig("teacher_publications", "t360-pub"));
  const delPub = useMutation(delRowConfig("teacher_publications", "t360-pub"));
  const addAward = useMutation(addRowConfig("teacher_awards", "t360-awards"));
  const delAward = useMutation(delRowConfig("teacher_awards", "t360-awards"));
  const addProj = useMutation(addRowConfig("teacher_projects", "t360-projects"));
  const delProj = useMutation(delRowConfig("teacher_projects", "t360-projects"));
  const addSkill = useMutation(addRowConfig("teacher_skills", "t360-skills"));
  const delSkill = useMutation(delRowConfig("teacher_skills", "t360-skills"));
  const addLang = useMutation(addRowConfig("teacher_languages", "t360-langs"));
  const delLang = useMutation(delRowConfig("teacher_languages", "t360-langs"));
  const addLink = useMutation(addRowConfig("teacher_links", "t360-links"));
  const delLink = useMutation(delRowConfig("teacher_links", "t360-links"));

  const loading = profileLoading || tpLoading;

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-56 w-full rounded-[32px]" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-[22px]" />)}</div>
      </div>
    );
  }
  if (!profile) {
    return <div className="flex flex-col items-center justify-center py-24 gap-3"><UserX className="h-12 w-12" style={{ color: "hsl(var(--muted-foreground))" }} /><p className="text-base font-semibold" style={{ color: "hsl(var(--foreground))" }}>Профил ёфт нашуд</p></div>;
  }

  const totalHours = workload.reduce((s, w) => s + w.lecture_hours + w.seminar_hours + w.lab_hours, 0);
  const weeklyLimit = tp?.weekly_hours_limit ?? 36;
  const loadPct = weeklyLimit > 0 ? Math.round((totalHours / weeklyLimit) * 100) : 0;
  const yearsExp = tp?.work_start_date ? Math.floor((Date.now() - new Date(tp.work_start_date).getTime()) / (365.25 * 24 * 3600 * 1000)) : null;
  const distinctSubjects = [...new Map(workload.filter(w => w.subject).map(w => [w.subject!.id, w.subject!])).values()];
  const distinctGroups = [...new Set(workload.map(w => w.group?.name).filter(Boolean))];
  const maxSubjectHours = Math.max(1, ...distinctSubjects.map(s => workload.filter(w => w.subject?.id === s.id).reduce((sum, w) => sum + w.lecture_hours + w.seminar_hours + w.lab_hours, 0)));
  const upcomingLessons = [...schedule].sort((a, b) => WEEKDAY_ORDER.indexOf(a.weekday) - WEEKDAY_ORDER.indexOf(b.weekday) || (a.slot?.start_time ?? "").localeCompare(b.slot?.start_time ?? "")).slice(0, 5);

  const careerTimeline: TimelineEntry[] = [
    ...(tp?.work_start_date ? [{ id: "work-start", date: new Date(tp.work_start_date).getFullYear().toString(), title: `Оғози фаъолият — ${tp.position ?? "Устод"}`, subtitle: tp.department?.name_tg ?? undefined, accent: "emerald" as const, badge: "Корӣ" }] : []),
    ...experiences.map(e => ({ id: e.id, date: `${e.start_date?.slice(0, 4) ?? ""}${e.end_date ? " – " + e.end_date.slice(0, 4) : e.is_current ? " – ҳоло" : ""}`, title: `${e.position} — ${e.organization}`, subtitle: e.description ?? undefined, accent: "blue" as const, badge: "Таҷриба" })),
    ...educations.map(e => ({ id: e.id, date: `${e.start_year ?? ""}${e.end_year ? " – " + e.end_year : ""}`, title: `${e.degree} — ${e.institution}`, subtitle: e.field ?? undefined, accent: "violet" as const, badge: "Таҳсилот" })),
  ].sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  const insights: QuickInsight[] = [];
  if (loadPct > 100) insights.push({ text: `Сарбории ҳозира аз ҳадди ${weeklyLimit} соат/ҳафта ${loadPct - 100}% зиёд аст.`, tone: "critical" });
  else if (loadPct > 0) insights.push({ text: `Сарбории ҳозира ${loadPct}% аз ҳадди ${weeklyLimit} соат/ҳафта.`, tone: loadPct > 85 ? "warning" : "good" });
  else insights.push({ text: "Сарбории семестри ҷорӣ ҳанӯз сабт нашудааст.", tone: "neutral" });
  if (analytics?.avg != null) insights.push({ text: `Балли миёнаи донишҷӯён дар фанҳои таълимдиҳанда: ${analytics.avg} (${analytics.passRate}% муваффақ).`, tone: analytics.avg >= 60 ? "good" : "critical" });
  if (distinctSubjects.length > 0) insights.push({ text: `Дар семестри ҷорӣ ${distinctSubjects.length} фан ба ${distinctGroups.length} гурӯҳ дарс медиҳад.`, tone: "neutral" });
  if (publications.length > 0) insights.push({ text: `${publications.length} нашрияи илмӣ дар профил сабт шудааст.`, tone: "good" });

  const aiPrompt = tp ? [
    `Ту ёрдамчии таҳлилии кадрҳо ҳастӣ. Дар асоси рақамҳои зерин 2-3 ҷумлаи кӯтоҳи хулосавӣ бо забони тоҷикӣ бинавис (бе сарлавҳа, бе рӯйхат):`,
    `Вазифа: ${tp.position ?? "—"}, дараҷа: ${DEGREE_LABEL[tp.academic_degree] ?? tp.academic_degree}`,
    `Сарбории ҳафтаина: ${totalHours}/${weeklyLimit} соат`,
    `Фанҳо: ${distinctSubjects.length}, Гурӯҳҳо: ${distinctGroups.length}`,
    analytics?.avg != null ? `Балли миёнаи донишҷӯён: ${analytics.avg}, муваффақият: ${analytics.passRate}%` : "",
    `Нашрия: ${publications.length}, Мукофот: ${awards.length}`,
  ].filter(Boolean).join("\n") : null;

  const fullName = `${profile.last_name ?? ""} ${profile.first_name ?? ""}`.trim();
  const headline = `${tp?.position ?? "Устод"}${tp?.department?.name_tg ? " · " + tp.department.name_tg : ""}`;
  const badgeTexts = [
    tp?.academic_degree && tp.academic_degree !== "none" ? DEGREE_LABEL[tp.academic_degree] : null,
    tp?.is_full_time ? "Штатӣ" : "Ғайриштатӣ",
    tp?.faculty?.name_tg,
  ].filter(Boolean) as string[];

  const handleDownloadPdf = async () => {
    const sections: PrintSection[] = [
      { title: "Сарбории семестри ҷорӣ", columns: [{ key: "subject", label: "Фан" }, { key: "group", label: "Гурӯҳ" }, { key: "hours", label: "Соат" }], rows: workload.map(w => ({ subject: w.subject?.name_tg ?? "—", group: w.group?.name ?? "—", hours: w.lecture_hours + w.seminar_hours + w.lab_hours })) },
      { title: "Таҷриба ва таҳсилот", columns: [{ key: "period", label: "Давра" }, { key: "title", label: "Унвон" }], rows: careerTimeline.map(t => ({ period: t.date, title: t.title })) },
      { title: "Нашрияҳо", columns: [{ key: "title", label: "Сарлавҳа" }, { key: "year", label: "Сол" }], rows: publications.map(p => ({ title: p.title, year: p.year ?? "—" })) },
    ];
    await exportProfilePdf({
      role: "teacher", photoUrl: profile.avatar_url, fullName, headline, idText: profile.email ?? "",
      badges: badgeTexts, qrPayload: `SMARTUMS|TEACHER|${fullName}|${profile.email ?? ""}`,
      infoRows: [
        { label: "Email", value: profile.email ?? "" }, { label: "Телефон", value: profile.phone ?? "" },
        { label: "Кафедра", value: tp?.department?.name_tg ?? "" }, { label: "Факултет", value: tp?.faculty?.name_tg ?? "" },
        { label: "Сарборӣ", value: `${totalHours}/${weeklyLimit} соат` }, { label: "Фанҳо", value: String(distinctSubjects.length) },
      ],
      sections,
    });
  };

  return (
    <div className="space-y-5">
      <div className="no-print space-y-5">
        <ProfileHero
          gradientFrom="hsl(221 83% 18%)" gradientTo="hsl(210 88% 42%)"
          avatarUrl={profile.avatar_url} firstName={profile.first_name} lastName={profile.last_name} middleName={profile.middle_name}
          userId={targetId} canEdit={canEdit} onEditClick={openEdit} onDownloadPdf={handleDownloadPdf}
          onAvatarChange={() => { qc.invalidateQueries({ queryKey: ["profile", targetId] }); }}
          subtitle={<>{tp?.position ?? "Устод"}{tp?.department?.name_tg ? ` · ${tp.department.name_tg}` : ""}{tp?.faculty?.name_tg ? ` · ${tp.faculty.name_tg}` : ""}</>}
          badges={<>
            {tp?.academic_degree && tp.academic_degree !== "none" && <Chip accent="violet">{DEGREE_LABEL[tp.academic_degree]}</Chip>}
            <Chip accent={tp?.is_full_time ? "emerald" : "amber"}>{tp?.is_full_time ? "Штатӣ" : "Ғайриштатӣ"}</Chip>
            {yearsExp != null && <Chip accent="cyan">{yearsExp} сол таҷриба</Chip>}
          </>}
          kpis={<>
            <KpiTile label="Сарборӣ (соат)" value={`${totalHours}/${weeklyLimit}`} accent="blue" icon={Briefcase} />
            <KpiTile label="Фан" value={distinctSubjects.length} accent="cyan" icon={BookOpen} />
            <KpiTile label="Нашрия" value={publications.length} accent="violet" icon={GraduationCap} />
            <KpiTile label="Мукофот" value={awards.length} accent="amber" icon={Award} />
          </>}
        />

        <PillTabs items={TABS} active={tab} onChange={setTab} />

        {tab === "workspace" && (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
            <div className="xl:col-span-2 space-y-5">
              <Panel title="Сарборӣ ва самаранокии таълим" icon={Briefcase} accent="blue">
                <div className="flex flex-col sm:flex-row items-center gap-6">
                  <RingGauge pct={loadPct} accent={loadPct > 100 ? "rose" : loadPct > 85 ? "amber" : "blue"} label="сарборӣ" value={`${totalHours}с`} size={116} />
                  <RingGauge pct={analytics?.passRate ?? 0} accent={(analytics?.passRate ?? 0) >= 60 ? "emerald" : "rose"} label="муваффақият" size={116} />
                  <div className="flex-1 w-full grid grid-cols-2 gap-3">
                    <MiniStat label="Фанҳо" value={distinctSubjects.length} accent="cyan" icon={BookOpen} />
                    <MiniStat label="Гурӯҳҳо" value={distinctGroups.length} accent="violet" icon={Users2} />
                    <MiniStat label="Балли миёна" value={analytics?.avg ?? "—"} accent="amber" icon={GraduationCap} />
                    <MiniStat label="Ҳадди ҳафта" value={`${weeklyLimit}с`} accent="blue" icon={Briefcase} />
                  </div>
                </div>
                {distinctSubjects.length > 0 && (
                  <div className="mt-6 pt-5 border-t space-y-2.5" style={{ borderColor: "hsl(var(--border))" }}>
                    <p className="text-[10.5px] font-bold uppercase" style={{ color: "hsl(var(--muted-foreground))" }}>Тақсимоти соатҳо аз рӯи фан</p>
                    {distinctSubjects.map(s => {
                      const hrs = workload.filter(w => w.subject?.id === s.id).reduce((sum, w) => sum + w.lecture_hours + w.seminar_hours + w.lab_hours, 0);
                      return <HBar key={s.id} label={s.name_tg} value={hrs} max={maxSubjectHours} accent="blue" />;
                    })}
                  </div>
                )}
              </Panel>

              <Panel title="Ин ҳафта" icon={CalendarClock} accent="cyan" actions={<button onClick={() => setTab("schedule")} className="text-[11px] font-semibold" style={{ color: "hsl(210 85% 52%)" }}>Ҷадвали пурра →</button>}>
                {scheduleLoading ? <LoadingBlock /> : upcomingLessons.length === 0 ? <EmptyBlock text="Ҷадвал сабт нашудааст" /> : (
                  <div className="space-y-2">
                    {upcomingLessons.map(l => (
                      <div key={l.id} className="flex items-center gap-3 p-3 rounded-2xl" style={{ background: "hsl(var(--muted)/0.5)" }}>
                        <div className="w-16 flex-shrink-0"><p className="text-[10.5px] font-bold" style={{ color: "hsl(210 85% 52%)" }}>{WEEKDAY_LABEL[l.weekday]?.slice(0, 3)}</p><p className="text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>{l.slot?.start_time?.slice(0, 5)}</p></div>
                        <div className="flex-1 min-w-0"><p className="text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{l.subject?.name_tg}</p><p className="text-[11px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{l.group?.name}</p></div>
                        <Chip accent="blue">{l.lesson_kind}</Chip>
                      </div>
                    ))}
                  </div>
                )}
              </Panel>
            </div>
            <div className="space-y-5">
              <AIInsightCard prompt={aiPrompt} insights={insights} gradientFrom="hsl(221 70% 22%)" gradientTo="hsl(200 75% 32%)" />
            </div>
          </div>
        )}

        {tab === "workload" && (
          <Panel title="Сарбории пурраи семестри ҷорӣ" icon={Briefcase} accent="blue">
            {workloadLoading ? <LoadingBlock /> : workload.length === 0 ? <EmptyBlock text="Сарбории семестри ҷорӣ сабт нашудааст" /> : (
              <div className="space-y-2">
                {workload.map(w => {
                  const hrs = w.lecture_hours + w.seminar_hours + w.lab_hours;
                  return (
                    <div key={w.id} className="flex items-center gap-3 p-3.5 rounded-2xl" style={{ background: "hsl(var(--muted)/0.5)" }}>
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-bold truncate" style={{ color: "hsl(var(--foreground))" }}>{w.subject?.name_tg ?? "—"}</p>
                        <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{w.group?.name ?? "—"} · {w.lecture_hours}л + {w.seminar_hours}с + {w.lab_hours}лаб</p>
                      </div>
                      <span className="text-[15px] font-black flex-shrink-0" style={{ color: "hsl(210 85% 52%)" }}>{hrs}с</span>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
        )}

        {tab === "schedule" && (
          <Panel title="Ҷадвали ҳафтаинаи семестри ҷорӣ" icon={CalendarClock} accent="cyan">
            {scheduleLoading ? <LoadingBlock /> : schedule.length === 0 ? <EmptyBlock text="Ҷадвал сабт нашудааст" /> : (
              <div className="space-y-5">
                {WEEKDAY_ORDER.map(day => {
                  const dayLessons = schedule.filter(l => l.weekday === day);
                  if (!dayLessons.length) return null;
                  return (
                    <div key={day}>
                      <p className="text-[11px] font-black uppercase tracking-wide mb-2" style={{ color: "hsl(var(--muted-foreground))" }}>{WEEKDAY_LABEL[day] ?? day}</p>
                      <div className="space-y-2">
                        {dayLessons.sort((a, b) => (a.slot?.start_time ?? "").localeCompare(b.slot?.start_time ?? "")).map(l => (
                          <div key={l.id} className="flex items-center gap-3 p-3 rounded-2xl" style={{ border: "1px solid hsl(var(--border))" }}>
                            <div className="text-center w-14 flex-shrink-0"><p className="text-[11.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{l.slot?.start_time?.slice(0, 5)}</p><p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{l.slot?.end_time?.slice(0, 5)}</p></div>
                            <div className="flex-1 min-w-0"><p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{l.subject?.name_tg}</p><p className="text-[11px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{l.group?.name}{l.classroom && ` · ${l.classroom.building}-${l.classroom.number}`}</p></div>
                            <Chip accent="blue">{l.lesson_kind}</Chip>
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

        {tab === "profile" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Panel title="Маълумоти тамос ва хизматӣ" icon={Building2} accent="blue">
              <div className="space-y-3">
                {[
                  { icon: Mail, label: "Email", value: profile.email },
                  { icon: Phone, label: "Телефон", value: profile.phone },
                  { icon: Building2, label: "Кафедра", value: tp?.department?.name_tg },
                  { icon: Building2, label: "Факултет", value: tp?.faculty?.name_tg },
                  { icon: GraduationCap, label: "Ихтисос", value: tp?.specialization },
                  { icon: Briefcase, label: "Санаи оғоз", value: tp?.work_start_date },
                ].filter(r => r.value).map((r, i) => (
                  <div key={i} className="flex items-center gap-2.5 py-2 border-b last:border-0" style={{ borderColor: "hsl(var(--border))" }}>
                    <r.icon className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                    <span className="text-[11.5px] w-28 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>{r.label}</span>
                    <span className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{r.value}</span>
                  </div>
                ))}
              </div>
            </Panel>
            <Panel title="Малака, забон ва ҳаволаҳо" icon={Sparkles} accent="cyan"
              actions={canEdit && <div className="flex gap-1.5"><Button size="sm" variant="outline" className="h-7 text-[11px] rounded-lg gap-1 px-2" onClick={() => setSkillDialog(true)}><Plus className="h-3 w-3" />Малака</Button><Button size="sm" variant="outline" className="h-7 text-[11px] rounded-lg gap-1 px-2" onClick={() => setLangDialog(true)}><Plus className="h-3 w-3" />Забон</Button><Button size="sm" variant="outline" className="h-7 text-[11px] rounded-lg gap-1 px-2" onClick={() => setLinkDialog(true)}><Plus className="h-3 w-3" />Ҳавола</Button></div>}>
              <div className="flex flex-wrap gap-1.5">
                {skills.map(s => <span key={s.id} className="inline-flex items-center gap-1"><Chip accent="blue">{s.skill}</Chip>{canEdit && <button onClick={() => delSkill.mutate(s.id)} style={{ color: "hsl(0 84% 60%)" }}>×</button>}</span>)}
                {languages.map(l => <span key={l.id} className="inline-flex items-center gap-1"><Chip accent="cyan">{l.language} · {l.proficiency}</Chip>{canEdit && <button onClick={() => delLang.mutate(l.id)} style={{ color: "hsl(0 84% 60%)" }}>×</button>}</span>)}
                {links.map(l => <a key={l.id} href={l.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1"><Chip accent="violet"><Link2 className="h-2.5 w-2.5 inline mr-0.5" />{l.platform}</Chip></a>)}
                {skills.length === 0 && languages.length === 0 && links.length === 0 && <EmptyBlock text="Маълумот нест" />}
              </div>
            </Panel>
            <Panel title="Ҳамкасбон дар кафедра" icon={Users2} accent="violet" className="lg:col-span-2">
              {colleagues.length === 0 ? <EmptyBlock text="Ҳамкасб ёфт нашуд" /> : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {colleagues.map(c => (
                    <div key={c.user_id} className="flex items-center gap-2.5 px-3 py-2.5 rounded-2xl" style={{ background: "hsl(var(--muted)/0.5)" }}>
                      <div className="h-8 w-8 rounded-xl flex items-center justify-center text-[10px] font-bold flex-shrink-0" style={{ background: "hsl(210 90% 60% / 0.12)", color: "hsl(210 85% 52%)" }}>{initials(c.last_name, c.first_name)}</div>
                      <div className="min-w-0"><p className="text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{c.last_name} {c.first_name}</p>{c.position && <p className="text-[10.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{c.position}</p>}</div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>
        )}

        {tab === "career" && (
          <Panel title="Таърихи корӣ ва таҳсилот" icon={GraduationCap} accent="violet"
            actions={canEdit && (
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="h-8 text-[11.5px] rounded-xl gap-1" onClick={() => setExpDialog(true)}><Plus className="h-3 w-3" />Таҷриба</Button>
                <Button size="sm" variant="outline" className="h-8 text-[11.5px] rounded-xl gap-1" onClick={() => setEduDialog(true)}><Plus className="h-3 w-3" />Таҳсилот</Button>
              </div>
            )}>
            <Timeline entries={careerTimeline} />
            {canEdit && (educations.length > 0 || experiences.length > 0) && (
              <div className="mt-5 pt-5 border-t space-y-2" style={{ borderColor: "hsl(var(--border))" }}>
                <p className="text-[10.5px] font-bold uppercase" style={{ color: "hsl(var(--muted-foreground))" }}>Идоракунӣ</p>
                {educations.map(e => (
                  <div key={e.id} className="flex items-center justify-between text-[12px] py-1"><span style={{ color: "hsl(var(--muted-foreground))" }}>{e.degree} — {e.institution}</span>
                    <button onClick={async () => { if (await confirmDialog("Нест кунам?")) delEdu.mutate(e.id); }} style={{ color: "hsl(0 84% 60%)" }}><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                ))}
                {experiences.map(e => (
                  <div key={e.id} className="flex items-center justify-between text-[12px] py-1"><span style={{ color: "hsl(var(--muted-foreground))" }}>{e.position} — {e.organization}</span>
                    <button onClick={async () => { if (await confirmDialog("Нест кунам?")) delExp.mutate(e.id); }} style={{ color: "hsl(0 84% 60%)" }}><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        )}

        {tab === "research" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Panel title="Нашрияҳо" icon={BookOpen} accent="blue" actions={canEdit && <Button size="sm" variant="outline" className="h-8 text-[11.5px] rounded-xl gap-1" onClick={() => setPubDialog(true)}><Plus className="h-3 w-3" />Илова</Button>}>
              {publications.length === 0 ? <EmptyBlock text="Нашрия нест" /> : (
                <div className="space-y-2">{publications.map(p => (
                  <div key={p.id} className="flex items-start justify-between p-3 rounded-2xl" style={{ background: "hsl(var(--muted)/0.5)" }}>
                    <div><p className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{p.title}</p>{p.journal && <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{p.journal}</p>}{p.year && <p className="text-[10.5px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{p.year}</p>}</div>
                    {canEdit && <button onClick={async () => { if (await confirmDialog("Нест кунам?")) delPub.mutate(p.id); }} style={{ color: "hsl(0 84% 60%)" }}><Trash2 className="h-3.5 w-3.5" /></button>}
                  </div>
                ))}</div>
              )}
            </Panel>
            <Panel title="Лоиҳаҳои илмӣ" icon={FlaskConical} accent="cyan" actions={canEdit && <Button size="sm" variant="outline" className="h-8 text-[11.5px] rounded-xl gap-1" onClick={() => setProjDialog(true)}><Plus className="h-3 w-3" />Илова</Button>}>
              {projects.length === 0 ? <EmptyBlock text="Лоиҳа нест" /> : (
                <div className="space-y-2">{projects.map(p => (
                  <div key={p.id} className="flex items-start justify-between p-3 rounded-2xl" style={{ background: "hsl(var(--muted)/0.5)" }}>
                    <div><p className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{p.title}</p>{p.role && <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{p.role}</p>}</div>
                    {canEdit && <button onClick={async () => { if (await confirmDialog("Нест кунам?")) delProj.mutate(p.id); }} style={{ color: "hsl(0 84% 60%)" }}><Trash2 className="h-3.5 w-3.5" /></button>}
                  </div>
                ))}</div>
              )}
            </Panel>
            <Panel title="Мукофотҳо" icon={Award} accent="amber" className="lg:col-span-2" actions={canEdit && <Button size="sm" variant="outline" className="h-8 text-[11.5px] rounded-xl gap-1" onClick={() => setAwardDialog(true)}><Plus className="h-3 w-3" />Илова</Button>}>
              {awards.length === 0 ? <EmptyBlock text="Мукофот нест" /> : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">{awards.map(a => (
                  <div key={a.id} className="flex items-start justify-between p-3 rounded-2xl" style={{ background: "hsl(var(--muted)/0.5)" }}>
                    <div><p className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{a.title}</p>{a.issuer && <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{a.issuer}{a.year ? ` · ${a.year}` : ""}</p>}</div>
                    {canEdit && <button onClick={async () => { if (await confirmDialog("Нест кунам?")) delAward.mutate(a.id); }} style={{ color: "hsl(0 84% 60%)" }}><Trash2 className="h-3.5 w-3.5" /></button>}
                  </div>
                ))}</div>
              )}
            </Panel>
          </div>
        )}

        {tab === "documents" && (
          <Panel title="Ҳуҷҷатҳо" icon={FolderOpen} accent="slate">
            {targetId && <PersonDocuments userId={targetId} canEdit={canEdit} />}
          </Panel>
        )}

        {tab === "activity" && (
          <Panel title="Фаъолияти охирин" icon={Activity} accent="rose">
            {targetId && <ActivityFeed actorId={targetId} />}
          </Panel>
        )}
      </div>

      <PrintView
        role="teacher" photoUrl={profile.avatar_url} firstName={profile.first_name} lastName={profile.last_name}
        headline={headline} idText={profile.email ?? ""} badges={badgeTexts}
        qrPayload={`SMARTUMS|TEACHER|${fullName}|${profile.email ?? ""}`}
        infoRows={[
          { label: "Email", value: profile.email ?? "" }, { label: "Телефон", value: profile.phone ?? "" },
          { label: "Кафедра", value: tp?.department?.name_tg ?? "" }, { label: "Факултет", value: tp?.faculty?.name_tg ?? "" },
          { label: "Сарборӣ", value: `${totalHours}/${weeklyLimit} соат` }, { label: "Фанҳо", value: String(distinctSubjects.length) },
        ]}
        sections={[
          { title: "Сарбории семестри ҷорӣ", columns: [{ key: "subject", label: "Фан" }, { key: "group", label: "Гурӯҳ" }, { key: "hours", label: "Соат" }], rows: workload.map(w => ({ subject: w.subject?.name_tg ?? "—", group: w.group?.name ?? "—", hours: w.lecture_hours + w.seminar_hours + w.lab_hours })) },
          { title: "Нашрияҳо", columns: [{ key: "title", label: "Сарлавҳа" }, { key: "year", label: "Сол" }], rows: publications.map(p => ({ title: p.title, year: p.year ?? "—" })) },
        ]}
      />

      {/* ── Dialogs (canEdit only) ── */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="rounded-2xl"><DialogHeader><DialogTitle className="flex items-center gap-2"><Edit2 className="h-4 w-4" />Таҳрири маълумот</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">Телефон</Label><Input className="h-9 mt-1" value={editForm.phone} onChange={e => setEditForm(p => ({ ...p, phone: e.target.value }))} /></div>
            <div><Label className="text-xs">Вазифа</Label><Input className="h-9 mt-1" value={editForm.position} onChange={e => setEditForm(p => ({ ...p, position: e.target.value }))} /></div>
            <div><Label className="text-xs">Ихтисос</Label><Input className="h-9 mt-1" value={editForm.specialization} onChange={e => setEditForm(p => ({ ...p, specialization: e.target.value }))} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setEditOpen(false)}>Бекор</Button><Button disabled={saveEdit.isPending} onClick={() => saveEdit.mutate()}>{saveEdit.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Захира"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={eduDialog} onOpenChange={setEduDialog}>
        <DialogContent className="rounded-2xl"><DialogHeader><DialogTitle>Таҳсилоти нав</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">Муассиса</Label><Input className="h-9 mt-1" value={eduForm.institution} onChange={e => setEduForm(p => ({ ...p, institution: e.target.value }))} /></div>
            <div><Label className="text-xs">Дараҷа</Label><Input className="h-9 mt-1" value={eduForm.degree} onChange={e => setEduForm(p => ({ ...p, degree: e.target.value }))} placeholder="Бакалавр, Магистр…" /></div>
            <div><Label className="text-xs">Соҳа</Label><Input className="h-9 mt-1" value={eduForm.field} onChange={e => setEduForm(p => ({ ...p, field: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label className="text-xs">Соли оғоз</Label><Input className="h-9 mt-1" type="number" value={eduForm.start_year} onChange={e => setEduForm(p => ({ ...p, start_year: e.target.value }))} /></div>
              <div><Label className="text-xs">Соли анҷом</Label><Input className="h-9 mt-1" type="number" value={eduForm.end_year} onChange={e => setEduForm(p => ({ ...p, end_year: e.target.value }))} /></div>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setEduDialog(false)}>Бекор</Button>
            <Button disabled={addEdu.isPending} onClick={() => { if (!eduForm.institution || !eduForm.degree) return toast.error("Майдонҳои лозимиро пур кунед"); addEdu.mutate({ ...eduForm, start_year: eduForm.start_year ? +eduForm.start_year : null, end_year: eduForm.end_year ? +eduForm.end_year : null }, { onSuccess: () => { setEduDialog(false); setEduForm({ institution: "", degree: "", field: "", start_year: "", end_year: "" }); } }); }}>
              {addEdu.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Захира"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={expDialog} onOpenChange={setExpDialog}>
        <DialogContent className="rounded-2xl"><DialogHeader><DialogTitle>Таҷрибаи корӣ</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">Ташкилот</Label><Input className="h-9 mt-1" value={expForm.organization} onChange={e => setExpForm(p => ({ ...p, organization: e.target.value }))} /></div>
            <div><Label className="text-xs">Вазифа</Label><Input className="h-9 mt-1" value={expForm.position} onChange={e => setExpForm(p => ({ ...p, position: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label className="text-xs">Аз</Label><Input className="h-9 mt-1" type="date" value={expForm.start_date} onChange={e => setExpForm(p => ({ ...p, start_date: e.target.value }))} /></div>
              <div><Label className="text-xs">То</Label><Input className="h-9 mt-1" type="date" value={expForm.end_date} onChange={e => setExpForm(p => ({ ...p, end_date: e.target.value }))} /></div>
            </div>
            <div><Label className="text-xs">Тавсиф</Label><Textarea className="mt-1" rows={2} value={expForm.description} onChange={e => setExpForm(p => ({ ...p, description: e.target.value }))} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setExpDialog(false)}>Бекор</Button>
            <Button disabled={addExp.isPending} onClick={() => { if (!expForm.organization || !expForm.position) return toast.error("Майдонҳои лозимиро пур кунед"); addExp.mutate(expForm, { onSuccess: () => { setExpDialog(false); setExpForm({ organization: "", position: "", start_date: "", end_date: "", description: "" }); } }); }}>
              {addExp.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Захира"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={pubDialog} onOpenChange={setPubDialog}>
        <DialogContent className="rounded-2xl"><DialogHeader><DialogTitle>Нашрияи нав</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">Сарлавҳа</Label><Input className="h-9 mt-1" value={pubForm.title} onChange={e => setPubForm(p => ({ ...p, title: e.target.value }))} /></div>
            <div><Label className="text-xs">Маҷалла</Label><Input className="h-9 mt-1" value={pubForm.journal} onChange={e => setPubForm(p => ({ ...p, journal: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label className="text-xs">Сол</Label><Input className="h-9 mt-1" type="number" value={pubForm.year} onChange={e => setPubForm(p => ({ ...p, year: e.target.value }))} /></div>
              <div><Label className="text-xs">DOI</Label><Input className="h-9 mt-1" value={pubForm.doi} onChange={e => setPubForm(p => ({ ...p, doi: e.target.value }))} /></div>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setPubDialog(false)}>Бекор</Button>
            <Button onClick={() => { if (!pubForm.title) return; addPub.mutate({ ...pubForm, year: pubForm.year ? +pubForm.year : null }); setPubDialog(false); setPubForm({ title: "", journal: "", year: "", doi: "" }); }}>Захира</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={awardDialog} onOpenChange={setAwardDialog}>
        <DialogContent className="rounded-2xl"><DialogHeader><DialogTitle>Мукофоти нав</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">Сарлавҳа</Label><Input className="h-9 mt-1" value={awardForm.title} onChange={e => setAwardForm(p => ({ ...p, title: e.target.value }))} /></div>
            <div><Label className="text-xs">Додашуда аз</Label><Input className="h-9 mt-1" value={awardForm.issuer} onChange={e => setAwardForm(p => ({ ...p, issuer: e.target.value }))} /></div>
            <div><Label className="text-xs">Сол</Label><Input className="h-9 mt-1" type="number" value={awardForm.year} onChange={e => setAwardForm(p => ({ ...p, year: e.target.value }))} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setAwardDialog(false)}>Бекор</Button>
            <Button onClick={() => { if (!awardForm.title) return; addAward.mutate({ ...awardForm, year: awardForm.year ? +awardForm.year : null }); setAwardDialog(false); setAwardForm({ title: "", issuer: "", year: "", description: "" }); }}>Захира</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={projDialog} onOpenChange={setProjDialog}>
        <DialogContent className="rounded-2xl"><DialogHeader><DialogTitle>Лоиҳаи илмии нав</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">Сарлавҳа</Label><Input className="h-9 mt-1" value={projForm.title} onChange={e => setProjForm(p => ({ ...p, title: e.target.value }))} /></div>
            <div><Label className="text-xs">Нақш</Label><Input className="h-9 mt-1" value={projForm.role} onChange={e => setProjForm(p => ({ ...p, role: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label className="text-xs">Аз</Label><Input className="h-9 mt-1" type="date" value={projForm.start_date} onChange={e => setProjForm(p => ({ ...p, start_date: e.target.value }))} /></div>
              <div><Label className="text-xs">То</Label><Input className="h-9 mt-1" type="date" value={projForm.end_date} onChange={e => setProjForm(p => ({ ...p, end_date: e.target.value }))} /></div>
            </div>
            <div><Label className="text-xs">Тавсиф</Label><Textarea className="mt-1" rows={2} value={projForm.description} onChange={e => setProjForm(p => ({ ...p, description: e.target.value }))} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setProjDialog(false)}>Бекор</Button>
            <Button onClick={() => { if (!projForm.title) return; addProj.mutate(projForm); setProjDialog(false); setProjForm({ title: "", role: "", start_date: "", end_date: "", description: "" }); }}>Захира</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={skillDialog} onOpenChange={setSkillDialog}>
        <DialogContent className="rounded-2xl"><DialogHeader><DialogTitle>Малакаи нав</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">Ном</Label><Input className="h-9 mt-1" value={skillForm.skill} onChange={e => setSkillForm(p => ({ ...p, skill: e.target.value }))} /></div>
            <div><Label className="text-xs">Сатҳ</Label>
              <Select value={skillForm.level} onValueChange={v => setSkillForm(p => ({ ...p, level: v }))}>
                <SelectTrigger className="h-9 mt-1"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="beginner">Ибтидоӣ</SelectItem><SelectItem value="intermediate">Миёна</SelectItem><SelectItem value="advanced">Пешрафта</SelectItem><SelectItem value="expert">Эксперт</SelectItem></SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setSkillDialog(false)}>Бекор</Button>
            <Button onClick={() => { if (!skillForm.skill) return; addSkill.mutate(skillForm); setSkillDialog(false); setSkillForm({ skill: "", level: "intermediate" }); }}>Захира</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={langDialog} onOpenChange={setLangDialog}>
        <DialogContent className="rounded-2xl"><DialogHeader><DialogTitle>Забони нав</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">Забон</Label><Input className="h-9 mt-1" value={langForm.language} onChange={e => setLangForm(p => ({ ...p, language: e.target.value }))} /></div>
            <div><Label className="text-xs">Сатҳ</Label>
              <Select value={langForm.proficiency} onValueChange={v => setLangForm(p => ({ ...p, proficiency: v }))}>
                <SelectTrigger className="h-9 mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>{["A1", "A2", "B1", "B2", "C1", "C2", "native"].map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setLangDialog(false)}>Бекор</Button>
            <Button onClick={() => { if (!langForm.language) return; addLang.mutate(langForm); setLangDialog(false); setLangForm({ language: "", proficiency: "B2" }); }}>Захира</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={linkDialog} onOpenChange={setLinkDialog}>
        <DialogContent className="rounded-2xl"><DialogHeader><DialogTitle>Ҳаволаи нав</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">Платформа</Label>
              <Select value={linkForm.platform} onValueChange={v => setLinkForm(p => ({ ...p, platform: v }))}>
                <SelectTrigger className="h-9 mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>{["linkedin", "orcid", "researchgate", "github", "google_scholar", "other"].map(pl => <SelectItem key={pl} value={pl}>{pl}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label className="text-xs">URL</Label><Input className="h-9 mt-1" value={linkForm.url} onChange={e => setLinkForm(p => ({ ...p, url: e.target.value }))} placeholder="https://…" /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setLinkDialog(false)}>Бекор</Button>
            <Button onClick={() => { if (!linkForm.url) return; addLink.mutate(linkForm); setLinkDialog(false); setLinkForm({ platform: "linkedin", url: "" }); }}>Захира</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
