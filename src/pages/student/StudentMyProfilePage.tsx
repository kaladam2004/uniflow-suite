import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PersonDocuments } from "@/components/profile/PersonDocuments";
import { ProfileHero } from "@/components/profile360/Hero";
import { PrintView } from "@/components/profile360/PrintView";
import { exportProfilePdf } from "@/lib/exportProfilePdf";
import { Panel, Chip, KpiTile, Timeline, EmptyBlock, type TimelineEntry, type AccentKey } from "@/components/profile360/primitives";
import {
  User, Mail, Phone, MapPin, TrendingUp, BookOpen, CalendarClock, ShieldAlert,
  FolderOpen, ScrollText, IdCard, Fingerprint, Building2, GraduationCap, HeartHandshake, Cake,
} from "lucide-react";

const STATUS_MAP: Record<string, string> = { applicant: "Довталаб", active: "Фаъол", academic_leave: "Таътили академӣ", expelled: "Ихроҷ", graduated: "Хатмкарда", transferred: "Кӯчонда шуд" };
const EDU_LEVEL: Record<string, string> = { bachelor: "Бакалавр", specialist: "Мутахассис", master: "Магистр", phd: "PhD" };
const ORDER_TYPE_LABEL: Record<string, string> = { admission: "Қабул", enroll: "Қабул", expulsion: "Хориҷкунӣ", expel: "Хориҷкунӣ", transfer: "Интиқол", academic_leave: "Таътили академӣ", graduation: "Хатм", reinstatement: "Барқарорсозӣ" };
const SOCIAL_CATEGORY_LABEL: Record<string, string> = { half_orphan: "Ятими нопурра", orphan: "Ятим", disabled: "Маъюб" };

export default function StudentMyProfilePage() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ["smp-profile", user?.id],
    enabled: !!user?.id,
    queryFn: async () => (await supabase.from("profiles").select("*").eq("user_id", user!.id).single()).data,
  });

  const { data: student, isLoading: studentLoading } = useQuery({
    queryKey: ["smp-student", user?.id],
    enabled: !!user?.id,
    queryFn: async () =>
      (await supabase.from("students").select("*, faculty:faculties(id, name_tg), group:groups(id, name, code), department:departments(id, name_tg)").eq("user_id", user!.id).maybeSingle()).data,
  });

  const sid = student?.id;
  const { data: attendance = [] } = useQuery({
    queryKey: ["smp-attendance", sid],
    enabled: !!sid,
    queryFn: async () => (await supabase.from("attendance").select("status").eq("student_id", sid!)).data ?? [],
  });
  const { data: results = [] } = useQuery({
    queryKey: ["smp-results", sid],
    enabled: !!sid,
    queryFn: async () => (await supabase.from("final_results").select("*, subject:subjects(name_tg)").eq("student_id", sid!)).data ?? [],
  });
  const { data: riskAlerts = [] } = useQuery({
    queryKey: ["smp-risk", sid],
    enabled: !!sid,
    queryFn: async () => (await supabase.from("risk_alerts").select("*").eq("student_id", sid!).eq("is_resolved", false)).data ?? [],
  });
  const { data: studentOrders = [] } = useQuery({
    queryKey: ["smp-orders", sid],
    enabled: !!sid,
    queryFn: async () => {
      const { data } = await (supabase as any).from("student_orders").select("*").eq("student_id", sid!).is("deleted_at", null).order("created_at", { ascending: false });
      return (data ?? []) as { id: string; type?: string; order_type?: string; status: string; order_date: string | null; created_at: string; reason: string | null }[];
    },
  });

  const loading = profileLoading || studentLoading;
  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-56 w-full rounded-[32px] animate-pulse" style={{ background: "hsl(var(--muted))" }} />
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-24 rounded-[22px] animate-pulse" style={{ background: "hsl(var(--muted))" }} />)}
        </div>
      </div>
    );
  }
  if (!profile) {
    return <div className="flex flex-col items-center justify-center py-24 gap-3"><User className="h-12 w-12" style={{ color: "hsl(var(--muted-foreground))" }} /><p className="text-base font-semibold" style={{ color: "hsl(var(--foreground))" }}>Профил ёфт нашуд</p></div>;
  }

  const totalLessons = attendance.length;
  const presentCount = attendance.filter((a) => a.status === "present").length;
  const attendancePct = totalLessons > 0 ? Math.round((presentCount / totalLessons) * 100) : 0;
  const activeRisk = riskAlerts.length;

  const timeline: TimelineEntry[] = [
    ...(student?.admission_year ? [{ id: "admission", date: String(student.admission_year), title: "Қабул ба донишгоҳ", subtitle: student.faculty?.name_tg, accent: "emerald" as const, badge: "Қабул" }] : []),
    ...studentOrders.map((o) => {
      const type = o.type ?? o.order_type ?? "other";
      return { id: o.id, date: o.order_date ?? o.created_at?.slice(0, 10), title: ORDER_TYPE_LABEL[type] ?? type, subtitle: o.reason ?? undefined, accent: (type === "expulsion" || type === "expel" ? "rose" : "blue") as AccentKey, badge: o.status };
    }),
  ].sort((a, b) => (b.date || "").localeCompare(a.date || ""));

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
        { title: "Натиҷаҳои ниҳоӣ", columns: [{ key: "subject", label: "Фан" }, { key: "score", label: "Балл" }, { key: "grade", label: "Баҳо" }], rows: results.map((r) => ({ subject: r.subject?.name_tg ?? "—", score: r.final_score?.toFixed(1) ?? "—", grade: r.letter_grade ?? "—" })) },
        { title: "Таърихи академӣ", columns: [{ key: "date", label: "Сана" }, { key: "title", label: "Рӯйдод" }], rows: timeline.map((t) => ({ date: t.date, title: t.title })) },
      ],
    });
  };

  return (
    <div className="space-y-5">
      <div className="no-print space-y-5">
        <ProfileHero
          gradientFrom="hsl(255 55% 16%)" gradientTo="hsl(265 65% 32%)"
          avatarUrl={profile.avatar_url} firstName={profile.first_name} lastName={profile.last_name} middleName={profile.middle_name}
          userId={user?.id} canEdit={false} onDownloadPdf={handleDownloadPdf}
          onAvatarChange={() => qc.invalidateQueries({ queryKey: ["smp-profile"] })}
          subtitle={<>{student?.student_id_number && <span className="font-mono">{student.student_id_number}</span>} · {profile.email}</>}
          badges={<>
            {student?.status && <Chip accent={student.status === "active" ? "emerald" : "amber"}>{STATUS_MAP[student.status] ?? student.status}</Chip>}
            {student?.faculty && <Chip accent="blue">{student.faculty.name_tg}</Chip>}
            {student?.group && <Chip accent="violet">{student.group.name}</Chip>}
            {student?.course && <Chip accent="cyan">{student.course}-курс</Chip>}
          </>}
          kpis={<>
            <KpiTile label="GPA" value={student?.gpa?.toFixed(2) ?? "0.00"} accent={(student?.gpa ?? 0) >= 3 ? "emerald" : "rose"} icon={TrendingUp} />
            <KpiTile label="Кредитҳо" value={student?.total_credits ?? 0} accent="blue" icon={BookOpen} />
            <KpiTile label="Ҳузур" value={`${attendancePct}%`} accent={attendancePct >= 75 ? "emerald" : "amber"} icon={CalendarClock} />
            <KpiTile label="Хатар" value={activeRisk} accent={activeRisk > 0 ? "rose" : "emerald"} icon={ShieldAlert} />
          </>}
        />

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
                  { icon: HeartHandshake, label: "Категорияи иҷтимоӣ", value: student?.social_category && student.social_category !== "none" ? (SOCIAL_CATEGORY_LABEL[student.social_category] ?? student.social_category) : null },
                ].filter((r) => r.value).map((r, i) => (
                  <div key={i} className="flex items-center gap-2.5 py-2 border-b last:border-0" style={{ borderColor: "hsl(var(--border))" }}>
                    <r.icon className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                    <span className="text-[11.5px] w-28 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>{r.label}</span>
                    <span className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{r.value}</span>
                  </div>
                ))}
              </div>
            </Panel>

            <Panel title="Ҳуҷҷатҳо" icon={FolderOpen} accent="slate">
              {user?.id && <PersonDocuments userId={user.id} canEdit />}
            </Panel>
          </div>

          <div className="space-y-5">
            <Panel title="Таърихи академӣ" icon={ScrollText} accent="blue">
              {timeline.length === 0 ? <EmptyBlock text="Маълумот нест" /> : <Timeline entries={timeline} />}
            </Panel>
          </div>
        </div>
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
          { title: "Натиҷаҳои ниҳоӣ", columns: [{ key: "subject", label: "Фан" }, { key: "score", label: "Балл" }, { key: "grade", label: "Баҳо" }], rows: results.map((r) => ({ subject: r.subject?.name_tg ?? "—", score: r.final_score?.toFixed(1) ?? "—", grade: r.letter_grade ?? "—" })) },
          { title: "Таърихи академӣ", columns: [{ key: "date", label: "Сана" }, { key: "title", label: "Рӯйдод" }], rows: timeline.map((t) => ({ date: t.date, title: t.title })) },
        ]}
      />
    </div>
  );
}
