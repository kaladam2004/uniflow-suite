import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import * as XLSX from "xlsx";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Users, BookOpen, Clock, ScrollText,
  FileSpreadsheet, Download, Loader2, ChevronRight,
  GraduationCap, TrendingUp, CheckCircle,
  AlertCircle, ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { AttendanceExportDialog } from "@/components/smart/AttendanceExportDialog";

export default function HodReportsPage() {
  const { t } = useTranslation();
  const { roles } = useAuth();
  const [activeExport, setActiveExport] = useState<string | null>(null);

  const hodRole = roles.find(r => r.role === "head_of_department");
  const departmentId = hodRole?.department_id;
  const facultyId = hodRole?.faculty_id;

  // Teachers via user_roles
  const { data: teachers = [], isLoading: loadingTeachers } = useQuery({
    queryKey: ["hod-reports-teachers-roles", departmentId],
    enabled: !!departmentId,
    queryFn: async () => {
      const { data: roleRows } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "teacher")
        .eq("department_id", departmentId!)
        .is("revoked_at", null);
      const userIds = [...new Set((roleRows ?? []).map((r: any) => r.user_id).filter(Boolean))];
      if (!userIds.length) return [];

      const [profilesRes, tpRes] = await Promise.all([
        supabase.from("profiles").select("user_id, first_name, last_name, email, phone").in("user_id", userIds),
        supabase.from("teacher_profiles")
          .select("user_id, position, academic_degree, is_full_time, work_start_date, weekly_hours_limit")
          .in("user_id", userIds).is("deleted_at", null),
      ]);

      const profilesMap = new Map((profilesRes.data ?? []).map((p: any) => [p.user_id, p]));
      const tpMap = new Map((tpRes.data ?? []).map((t: any) => [t.user_id, t]));
      return userIds.map(uid => ({
        user_id: uid,
        ...(tpMap.get(uid) ?? {}),
        profile: profilesMap.get(uid) ?? null,
      }));
    },
  });

  const teacherIds = useMemo(() => teachers.map((t: any) => t.user_id), [teachers]);

  // Current semester
  const { data: currentSemester } = useQuery({
    queryKey: ["current-semester-hod-reports"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters")
        .select("id, type, academic_year:academic_years(name)")
        .eq("is_current", true).maybeSingle();
      return data;
    },
  });

  // All semesters (for export selectors)
  const { data: semesters = [] } = useQuery({
    queryKey: ["semesters-hod-reports"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters")
        .select("id, type, academic_year:academic_years(name)")
        .order("start_date", { ascending: false }).limit(6);
      return data ?? [];
    },
  });

  // Loads for current semester
  const { data: loads = [], isLoading: loadingLoads } = useQuery({
    queryKey: ["hod-reports-loads", departmentId, currentSemester?.id],
    enabled: teacherIds.length > 0 && !!currentSemester?.id,
    queryFn: async () => {
      const { data } = await supabase.from("teacher_loads")
        .select("id, teacher_id, hours_per_week, subject:subjects(id, name_tg), group:groups(id, name)")
        .eq("semester_id", currentSemester!.id)
        .in("teacher_id", teacherIds)
        .is("deleted_at", null);
      return data ?? [];
    },
  });

  // Syllabi
  const { data: syllabi = [], isLoading: loadingSyllabi } = useQuery({
    queryKey: ["hod-reports-syllabi", departmentId],
    enabled: teacherIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("syllabi")
        .select("id, teacher_id, status, created_at, title, subject:subjects(name_tg), semester:semesters(type, academic_year:academic_years(name))")
        .in("teacher_id", teacherIds)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  // ── Computed stats ──────────────────────────────────────────────────
  const stats = useMemo(() => {
    const subjectIds = new Set((loads as any[]).map((l: any) => l.subject?.id).filter(Boolean));
    const totalHours = (loads as any[]).reduce((acc: number, l: any) => acc + (l.hours_per_week ?? 0), 0);
    const approved = (syllabi as any[]).filter((s: any) => s.status === "approved").length;
    const submitted = (syllabi as any[]).filter((s: any) => s.status === "submitted").length;
    const teachersWithSyllabi = new Set((syllabi as any[]).filter((s: any) => ["submitted", "approved"].includes(s.status)).map((s: any) => s.teacher_id));
    const missingCount = teacherIds.filter(id => !teachersWithSyllabi.has(id)).length;

    return {
      teachers: teachers.length,
      subjects: subjectIds.size,
      totalHours,
      syllabiApproved: approved,
      syllabiSubmitted: submitted,
      syllabiMissing: missingCount,
      fullTime: teachers.filter((t: any) => t.is_full_time).length,
      partTime: teachers.filter((t: any) => !t.is_full_time).length,
      withDegree: teachers.filter((t: any) => t.academic_degree && t.academic_degree !== "none").length,
    };
  }, [teachers, loads, syllabi, teacherIds]);

  const semLabel = currentSemester
    ? `${(currentSemester as any).academic_year?.name} · ${currentSemester.type === "autumn" ? t("semesterType.autumn") : t("semesterType.spring")}`
    : t("hodReports.noSemester");

  const EXPORT_CATEGORIES = [
    { key: "teachers", label: t("hodReports.exportTeachers"), icon: Users },
    { key: "loads", label: t("hodReports.exportLoads"), icon: BookOpen },
    { key: "syllabi", label: t("hodReports.exportSyllabi"), icon: ScrollText },
    { key: "attendance", label: t("hodReports.exportAttendance"), icon: TrendingUp },
  ];

  return (
    <div className="space-y-5 w-full">

      {/* ── Header ── */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
            {t("hodReports.title")}
          </h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            {t("hodReports.desc")}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold px-3 py-1.5 rounded-xl" style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>
          <ShieldCheck className="h-3.5 w-3.5" />{semLabel}
        </span>
      </div>

      {/* ── Stat cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: Users, label: t("hodReports.totalStat"), value: stats.teachers, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
          { icon: BookOpen, label: t("hodReports.subjectsStat"), value: stats.subjects, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
          { icon: Clock, label: t("hodReports.hoursStat"), value: stats.totalHours, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
          { icon: AlertCircle, label: t("hodReports.missing"), value: stats.syllabiMissing, color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.1)" },
        ].map((s) => (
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

      {/* ── Detail Sections ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left: Teacher Breakdown */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-3 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
              <GraduationCap className="h-4.5 w-4.5" style={{ color: "hsl(258 76% 50%)" }} />
            </div>
            <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t("hodReports.staffSection")}</h3>
          </div>
          <div className="p-5 space-y-4">
            <ReportItem label={t("hodReports.fullTime")} value={stats.fullTime} total={stats.teachers} color="hsl(160 68% 30%)" />
            <ReportItem label={t("hodReports.partTime")} value={stats.partTime} total={stats.teachers} color="hsl(38 84% 38%)" />
            <ReportItem label={t("hodReports.withDegree")} value={stats.withDegree} total={stats.teachers} color="hsl(258 76% 50%)" />
            <div className="pt-4 grid grid-cols-3 gap-3" style={{ borderTop: "1px solid hsl(var(--border))" }}>
              {[
                { label: t("hodReports.totalStat"), value: stats.teachers, color: "hsl(var(--foreground))" },
                { label: t("hodReports.subjectsStat"), value: stats.subjects, color: "hsl(258 76% 50%)" },
                { label: t("hodReports.hoursStat"), value: stats.totalHours, color: "hsl(160 68% 30%)" },
              ].map(m => (
                <div key={m.label} className="text-center rounded-xl p-3" style={{ background: "hsl(var(--muted)/0.5)" }}>
                  <p className="text-[18px] font-bold" style={{ color: m.color }}>{m.value}</p>
                  <p className="text-[9.5px] font-semibold uppercase tracking-widest mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{m.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Syllabus Status */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-3 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(217 91% 60% / 0.12)" }}>
              <ScrollText className="h-4.5 w-4.5" style={{ color: "hsl(217 80% 48%)" }} />
            </div>
            <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t("hodReports.syllabiSection")}</h3>
          </div>
          <div className="p-5 space-y-4">
            <ReportItem label={t("hodReports.approved")} value={stats.syllabiApproved} total={syllabi.length || 1} color="hsl(160 68% 30%)" hideTotal={syllabi.length === 0} />
            <ReportItem label={t("hodReports.pending")} value={stats.syllabiSubmitted} total={syllabi.length || 1} color="hsl(38 84% 38%)" hideTotal={syllabi.length === 0} />
            <ReportItem label={t("hodReports.missing")} value={stats.syllabiMissing} total={stats.teachers || 1} color="hsl(0 72% 44%)" />
            <div className="pt-4" style={{ borderTop: "1px solid hsl(var(--border))" }}>
              {stats.syllabiMissing > 0 && (
                <div className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5" style={{ background: "hsl(0 78% 52% / 0.08)", border: "1px solid hsl(0 72% 44% / 0.25)" }}>
                  <AlertCircle className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(0 72% 44%)" }} />
                  <p className="text-[12px] font-semibold" style={{ color: "hsl(0 72% 44%)" }}>
                    {t("hodReports.missingAlert", { count: stats.syllabiMissing })}
                  </p>
                </div>
              )}
              {stats.syllabiMissing === 0 && teachers.length > 0 && (
                <div className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5" style={{ background: "hsl(160 70% 36% / 0.1)", border: "1px solid hsl(160 68% 30% / 0.25)" }}>
                  <CheckCircle className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(160 68% 30%)" }} />
                  <p className="text-[12px] font-semibold" style={{ color: "hsl(160 68% 30%)" }}>
                    {t("hodReports.allSubmitted")}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Export Suite ── */}
      <div className="rounded-2xl p-6 text-white relative overflow-hidden" style={{ background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 60%, #0f172a 100%)" }}>
        <div className="absolute top-0 right-0 w-64 h-64 rounded-full opacity-20 blur-3xl pointer-events-none" style={{ background: "radial-gradient(circle, #818cf8, transparent)" }} />
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-11 w-11 rounded-2xl flex items-center justify-center" style={{ background: "#6366f1" }}>
              <FileSpreadsheet className="h-5.5 w-5.5" />
            </div>
            <div>
              <h3 className="text-[17px] font-bold">{t("hodReports.exportTitle")}</h3>
              <p className="text-[10.5px] font-semibold uppercase tracking-widest text-indigo-300/70 mt-0.5">Ҳисоботи пурраи Excel — тамоми маълумоти кафедра</p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {EXPORT_CATEGORIES.map((b) => (
              <button key={b.key} onClick={() => setActiveExport(b.key)}
                className="flex items-center justify-between p-4 rounded-xl bg-white/5 hover:bg-white/10 transition-all border border-white/10">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-lg bg-white/5 flex items-center justify-center"><b.icon className="h-4 w-4 text-indigo-300" /></div>
                  <span className="text-[12.5px] font-semibold text-white/85">{b.label}</span>
                </div>
                <ChevronRight className="h-3.5 w-3.5 text-white/30" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Export Dialogs ── */}
      <TeachersExportDialog
        isOpen={activeExport === "teachers"}
        onClose={() => setActiveExport(null)}
        teachers={teachers as any[]}
      />
      <LoadsExportDialog
        isOpen={activeExport === "loads"}
        onClose={() => setActiveExport(null)}
        teacherIds={teacherIds}
        semesters={semesters as any[]}
      />
      <SyllabiExportDialog
        isOpen={activeExport === "syllabi"}
        onClose={() => setActiveExport(null)}
        syllabi={syllabi as any[]}
        teachers={teachers as any[]}
      />
      {facultyId && (
        <AttendanceExportDialog
          isOpen={activeExport === "attendance"}
          onClose={() => setActiveExport(null)}
          facultyId={facultyId}
        />
      )}
    </div>
  );
}

// ── Shared UI components ─────────────────────────────────────────────────────

function ReportItem({ label, value, total, color, hideTotal }: { label: string; value: number | undefined; total: number | undefined; color: string; hideTotal?: boolean }) {
  const percentage = total ? Math.min(100, Math.round(((value ?? 0) / total) * 100)) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{label}</span>
        <div className="flex items-center gap-1.5">
          <span className="text-[13px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{value ?? 0}</span>
          {!hideTotal && <span className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>/ {total}</span>}
        </div>
      </div>
      <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
        <div className="h-full rounded-full transition-all" style={{ width: `${hideTotal ? 100 : percentage}%`, background: color }} />
      </div>
    </div>
  );
}

// ── Column toggle chip ───────────────────────────────────────────────────────

function ColChip({ col, selected, onToggle }: { col: { key: string; label: string }; selected: boolean; onToggle: () => void }) {
  return (
    <div
      onClick={onToggle}
      className="flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer select-none transition-colors"
      style={selected
        ? { background: "hsl(258 83% 58% / 0.12)", borderColor: "hsl(258 76% 50%)" }
        : { background: "hsl(var(--card))", borderColor: "hsl(var(--border))" }}
    >
      <Checkbox checked={selected} onCheckedChange={() => {}} className="shrink-0" />
      <span className="text-[11px] font-semibold" style={{ color: selected ? "hsl(258 76% 50%)" : "hsl(var(--foreground))" }}>{col.label}</span>
    </div>
  );
}

// ── Teachers Export Dialog ───────────────────────────────────────────────────

function TeachersExportDialog({ isOpen, onClose, teachers }: any) {
  const { t } = useTranslation();

  const TEACHER_COLS = [
    { key: "last_name",       label: t("hodReports.colLastName") },
    { key: "first_name",      label: t("hodReports.colFirstName") },
    { key: "email",           label: t("hodReports.colEmail") },
    { key: "phone",           label: t("hodReports.colPhone") },
    { key: "position",        label: t("hodReports.colPosition") },
    { key: "academic_degree", label: t("hodReports.colDegree") },
    { key: "is_full_time",    label: t("hodReports.colWorkMode") },
    { key: "weekly_hours",    label: t("hodReports.colHoursWeek") },
  ];

  const DEGREE_LABEL: Record<string, string> = {
    none:      t("hodReports.degreeNone"),
    bachelor:  t("hodReports.degreeBachelor"),
    specialist: t("hodReports.degreeSpecialist"),
    master:    t("hodReports.degreeMaster"),
    phd:       t("hodReports.degreePhd"),
    professor: t("hodReports.degreeProfessor"),
  };

  const [selected, setSelected] = useState<string[]>(TEACHER_COLS.map(c => c.key));
  const [exporting, setExporting] = useState(false);

  const toggle = (key: string) =>
    setSelected(p => p.includes(key) ? p.filter(k => k !== key) : [...p, key]);

  const handleExport = async () => {
    if (!teachers.length) { toast.error(t("hodReports.noTeachersFound")); return; }
    if (!selected.length) { toast.error(t("hodReports.selectAtLeastOne")); return; }
    setExporting(true);
    try {
      const rows = teachers.map((teacher: any) => {
        const row: Record<string, any> = {};
        if (selected.includes("last_name"))       row[t("hodReports.colLastName")]  = teacher.profile?.last_name ?? "—";
        if (selected.includes("first_name"))      row[t("hodReports.colFirstName")] = teacher.profile?.first_name ?? "—";
        if (selected.includes("email"))           row[t("hodReports.colEmail")]     = teacher.profile?.email ?? "—";
        if (selected.includes("phone"))           row[t("hodReports.colPhone")]     = teacher.profile?.phone ?? "—";
        if (selected.includes("position"))        row[t("hodReports.colPosition")]  = teacher.position ?? "—";
        if (selected.includes("academic_degree")) row[t("hodReports.colDegree")]    = DEGREE_LABEL[teacher.academic_degree ?? "none"] ?? "—";
        if (selected.includes("is_full_time"))    row[t("hodReports.colWorkMode")]  = teacher.is_full_time ? t("hodReports.workModeFull") : t("hodReports.workModePart");
        if (selected.includes("weekly_hours"))    row[t("hodReports.colHoursWeek")] = teacher.weekly_hours_limit ?? "—";
        return row;
      });
      const ws = XLSX.utils.json_to_sheet(rows);
      ws["!cols"] = [{ wch: 18 }, { wch: 16 }, { wch: 24 }, { wch: 16 }, { wch: 22 }, { wch: 20 }, { wch: 12 }, { wch: 14 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, t("hodReports.exportTeachers"));
      XLSX.writeFile(wb, `kafedra_omuzgoron_${Date.now()}.xlsx`);
      toast.success(t("hodReports.teachersReady"));
      onClose();
    } catch { toast.error(t("hodReports.exportError")); }
    finally { setExporting(false); }
  };

  return (
    <ExportDialogShell isOpen={isOpen} onClose={onClose} title={t("hodReports.exportTeachers")} icon={Users} color="hsl(258 76% 50%)" bg="hsl(258 83% 58% / 0.12)">
      <div className="px-6 py-5 space-y-5 max-h-[55vh] overflow-y-auto">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="h-4 w-4" style={{ color: "hsl(258 76% 50%)" }} />
          <p className="text-[10.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{t("hodReports.columnsLabel")}</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {TEACHER_COLS.map(col => (
            <ColChip key={col.key} col={col} selected={selected.includes(col.key)} onToggle={() => toggle(col.key)} />
          ))}
        </div>
        <p className="text-[11px] font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>
          {t("hodReports.teacherCount", { count: teachers.length, cols: selected.length })}
        </p>
      </div>
      <ExportFooter onClose={onClose} onExport={handleExport} exporting={exporting} disabled={selected.length === 0} />
    </ExportDialogShell>
  );
}

// ── Loads Export Dialog ──────────────────────────────────────────────────────

function LoadsExportDialog({ isOpen, onClose, teacherIds, semesters }: any) {
  const { t } = useTranslation();

  const LOADS_COLS = [
    { key: "teacher",   label: t("hodReports.colTeacher") },
    { key: "subject",   label: t("hodReports.colSubject") },
    { key: "code",      label: t("hodReports.colSubjectCode") },
    { key: "group",     label: t("hodReports.colGroup") },
    { key: "hours",     label: t("hodReports.colHoursWeek") },
    { key: "lecture",   label: t("hodReports.colLecture") },
    { key: "seminar",   label: t("hodReports.colSeminar") },
    { key: "lab",       label: t("hodReports.colLab") },
  ];

  const [semesterId, setSemesterId] = useState<string>("");
  const [selected, setSelected] = useState<string[]>(LOADS_COLS.map(c => c.key));
  const [exporting, setExporting] = useState(false);

  const effectiveSem = semesterId || semesters[0]?.id || "";
  const toggle = (key: string) =>
    setSelected(p => p.includes(key) ? p.filter(k => k !== key) : [...p, key]);

  const handleExport = async () => {
    if (!teacherIds.length) { toast.error(t("hodReports.noTeachersFound")); return; }
    if (!effectiveSem) { toast.error(t("hodReports.selectSemester")); return; }
    if (!selected.length) { toast.error(t("hodReports.selectAtLeastOne")); return; }
    setExporting(true);
    try {
      // teacher_loads.teacher_id has no declared FK to profiles, so it can't be
      // embedded in the select — fetch profiles separately and merge client-side.
      const { data, error } = await supabase.from("teacher_loads")
        .select("teacher_id, hours_per_week, lecture_hours, seminar_hours, lab_hours, subject:subjects(name_tg, code), group:groups(name)")
        .eq("semester_id", effectiveSem)
        .in("teacher_id", teacherIds)
        .is("deleted_at", null);
      if (error) throw error;
      if (!data?.length) { toast.error(t("hodReports.noDataForSemester")); return; }

      const loadTeacherIds = [...new Set(data.map((l: any) => l.teacher_id).filter(Boolean))];
      const { data: profiles } = loadTeacherIds.length
        ? await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", loadTeacherIds)
        : { data: [] as any[] };
      const teacherMap = new Map((profiles ?? []).map((p: any) => [p.user_id, p]));

      const rows = data.map((l: any) => {
        const teacher = teacherMap.get(l.teacher_id);
        const row: Record<string, any> = {};
        if (selected.includes("teacher"))  row[t("hodReports.colTeacher")]     = `${teacher?.last_name ?? ""} ${teacher?.first_name ?? ""}`.trim() || "—";
        if (selected.includes("subject"))  row[t("hodReports.colSubject")]     = l.subject?.name_tg ?? "—";
        if (selected.includes("code"))     row[t("hodReports.colSubjectCode")] = l.subject?.code ?? "—";
        if (selected.includes("group"))    row[t("hodReports.colGroup")]       = l.group?.name ?? "—";
        if (selected.includes("hours"))    row[t("hodReports.colHoursWeek")]   = l.hours_per_week ?? 0;
        if (selected.includes("lecture"))  row[t("hodReports.colLecture")]     = l.lecture_hours ?? 0;
        if (selected.includes("seminar"))  row[t("hodReports.colSeminar")]     = l.seminar_hours ?? 0;
        if (selected.includes("lab"))      row[t("hodReports.colLab")]         = l.lab_hours ?? 0;
        return row;
      });

      const ws = XLSX.utils.json_to_sheet(rows);
      ws["!cols"] = [{ wch: 26 }, { wch: 30 }, { wch: 12 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 10 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, t("hodReports.exportLoads"));
      XLSX.writeFile(wb, `kafedra_yuklama_${Date.now()}.xlsx`);
      toast.success(t("hodReports.loadsReady"));
      onClose();
    } catch { toast.error(t("hodReports.exportError")); }
    finally { setExporting(false); }
  };

  return (
    <ExportDialogShell isOpen={isOpen} onClose={onClose} title={t("hodReports.exportLoads")} icon={BookOpen} color="hsl(217 80% 48%)" bg="hsl(217 91% 60% / 0.12)">
      <div className="px-6 py-5 space-y-5 max-h-[55vh] overflow-y-auto">
        <div className="space-y-2">
          <Label className="text-[10.5px] font-semibold uppercase tracking-widest ml-1" style={{ color: "hsl(var(--muted-foreground))" }}>{t("hodReports.semesterLabel")}</Label>
          <Select value={effectiveSem} onValueChange={setSemesterId}>
            <SelectTrigger className="h-10 rounded-xl text-[13px]">
              <SelectValue placeholder={t("hodReports.selectSemester")} />
            </SelectTrigger>
            <SelectContent>
              {semesters.map((s: any) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.academic_year?.name} — {s.type === "autumn" ? t("semesterType.autumn") : t("semesterType.spring")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <div className="flex items-center gap-2 mb-3">
            <FileSpreadsheet className="h-4 w-4" style={{ color: "hsl(217 80% 48%)" }} />
            <p className="text-[10.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{t("hodReports.columnsLabel")}</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {LOADS_COLS.map(col => (
              <ColChip key={col.key} col={col} selected={selected.includes(col.key)} onToggle={() => toggle(col.key)} />
            ))}
          </div>
        </div>
        <p className="text-[11px] font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>
          {t("hodReports.selectedCount", { count: selected.length })}
        </p>
      </div>
      <ExportFooter onClose={onClose} onExport={handleExport} exporting={exporting} disabled={selected.length === 0 || !effectiveSem} />
    </ExportDialogShell>
  );
}

// ── Syllabi Export Dialog ────────────────────────────────────────────────────

function SyllabiExportDialog({ isOpen, onClose, syllabi, teachers }: any) {
  const { t } = useTranslation();

  const SYLLABI_COLS = [
    { key: "teacher",   label: t("hodReports.colTeacher") },
    { key: "subject",   label: t("hodReports.colSubject") },
    { key: "year",      label: t("hodReports.colYear") },
    { key: "semester",  label: t("hodReports.colSemester") },
    { key: "status",    label: t("hodReports.colStatus") },
    { key: "date",      label: t("hodReports.colDate") },
  ];

  const STATUS_LABEL: Record<string, string> = {
    draft:     t("hodReports.statusDraft"),
    submitted: t("hodReports.statusSubmitted"),
    approved:  t("hodReports.statusApproved"),
    rejected:  t("hodReports.statusRejected"),
  };

  const [selected, setSelected] = useState<string[]>(SYLLABI_COLS.map(c => c.key));
  const [exporting, setExporting] = useState(false);

  const toggle = (key: string) =>
    setSelected(p => p.includes(key) ? p.filter(k => k !== key) : [...p, key]);

  const handleExport = async () => {
    if (!selected.length) { toast.error(t("hodReports.selectAtLeastOne")); return; }
    setExporting(true);
    try {
      const teacherMap = new Map(teachers.map((teacher: any) => [
        teacher.user_id,
        `${teacher.profile?.last_name ?? ""} ${teacher.profile?.first_name ?? ""}`.trim() || "—"
      ]));

      const rows = syllabi.map((s: any) => {
        const row: Record<string, any> = {};
        if (selected.includes("teacher"))  row[t("hodReports.colTeacher")]  = teacherMap.get(s.teacher_id) ?? "—";
        if (selected.includes("subject"))  row[t("hodReports.colSubject")]  = s.subject?.name_tg ?? s.title ?? "—";
        if (selected.includes("year"))     row[t("hodReports.colYear")]     = s.semester?.academic_year?.name ?? "—";
        if (selected.includes("semester")) row[t("hodReports.colSemester")] = s.semester?.type === "autumn" ? t("semesterType.autumn") : t("semesterType.spring");
        if (selected.includes("status"))   row[t("hodReports.colStatus")]   = STATUS_LABEL[s.status] ?? s.status;
        if (selected.includes("date"))     row[t("hodReports.colDate")]     = s.created_at ? new Date(s.created_at).toLocaleDateString("ru-RU") : "—";
        return row;
      });

      if (!rows.length) { toast.error(t("hodReports.noSyllabiFound")); return; }

      const ws = XLSX.utils.json_to_sheet(rows);
      ws["!cols"] = [{ wch: 26 }, { wch: 32 }, { wch: 12 }, { wch: 16 }, { wch: 16 }, { wch: 14 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, t("hodReports.exportSyllabi"));
      XLSX.writeFile(wb, `kafedra_syllabi_${Date.now()}.xlsx`);
      toast.success(t("hodReports.syllabiReady"));
      onClose();
    } catch { toast.error(t("hodReports.exportError")); }
    finally { setExporting(false); }
  };

  const approved = syllabi.filter((s: any) => s.status === "approved").length;
  const submitted = syllabi.filter((s: any) => s.status === "submitted").length;
  const missing = teachers.length - new Set(
    syllabi.filter((s: any) => ["submitted", "approved"].includes(s.status)).map((s: any) => s.teacher_id)
  ).size;

  return (
    <ExportDialogShell isOpen={isOpen} onClose={onClose} title={t("hodReports.exportSyllabi")} icon={ScrollText} color="hsl(160 68% 30%)" bg="hsl(160 70% 36% / 0.12)">
      <div className="px-6 py-5 space-y-5 max-h-[55vh] overflow-y-auto">
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { label: t("hodReports.syllabiApproveLabel"), value: approved, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
            { label: t("hodReports.syllabiPendingLabel"), value: submitted, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
            { label: t("hodReports.syllabiMissingLabel"), value: missing, color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.1)" },
          ].map(m => (
            <div key={m.label} className="text-center p-3.5 rounded-xl" style={{ background: m.bg }}>
              <p className="text-[18px] font-bold" style={{ color: m.color }}>{m.value}</p>
              <p className="text-[9.5px] font-semibold uppercase tracking-widest mt-0.5" style={{ color: m.color }}>{m.label}</p>
            </div>
          ))}
        </div>
        <div>
          <div className="flex items-center gap-2 mb-3">
            <FileSpreadsheet className="h-4 w-4" style={{ color: "hsl(160 68% 30%)" }} />
            <p className="text-[10.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{t("hodReports.columnsLabel")}</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {SYLLABI_COLS.map(col => (
              <ColChip key={col.key} col={col} selected={selected.includes(col.key)} onToggle={() => toggle(col.key)} />
            ))}
          </div>
        </div>
        <p className="text-[11px] font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>
          {t("hodReports.syllabiCount", { count: syllabi.length, cols: selected.length })}
        </p>
      </div>
      <ExportFooter onClose={onClose} onExport={handleExport} exporting={exporting} disabled={selected.length === 0} />
    </ExportDialogShell>
  );
}

// ── Shared Dialog Shell ──────────────────────────────────────────────────────

function ExportDialogShell({ isOpen, onClose, title, icon: Icon, color, bg, children }: any) {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: bg }}>
              <Icon className="h-5 w-5" style={{ color }} />
            </div>
            <DialogTitle className="text-[15px] font-bold text-left">{title}</DialogTitle>
          </div>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

function ExportFooter({ onClose, onExport, exporting, disabled }: any) {
  const { t } = useTranslation();
  return (
    <div className="px-6 pb-6 pt-5 flex items-center justify-end gap-3" style={{ borderTop: "1px solid hsl(var(--border))" }}>
      <Button variant="ghost" onClick={onClose} className="h-10 px-5 rounded-xl text-[13px] font-semibold">
        {t("hodReports.cancelBtn")}
      </Button>
      <Button
        onClick={onExport}
        disabled={exporting || disabled}
        className="h-10 px-6 rounded-xl text-[13px] font-semibold gap-2"
      >
        {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
        {t("hodReports.downloadBtn")}
      </Button>
    </div>
  );
}
