import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import * as XLSX from "xlsx";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Users, BookOpen, Clock, ScrollText,
  FileSpreadsheet, Download, Loader2, ChevronRight,
  GraduationCap, TrendingUp, CheckCircle,
  AlertCircle, ShieldCheck,
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { AttendanceExportDialog } from "@/components/smart/AttendanceExportDialog";

export default function HodReportsPage() {
  const { t } = useTranslation();
  const { user, roles } = useAuth();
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


  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-10 pb-20">

        {/* ── Header ── */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.4em] text-indigo-500">
              <div className="w-10 h-[2px] bg-indigo-500" />
              {t("hodReports.eyebrow")}
            </div>
            <h1 className="text-5xl font-black text-slate-900 tracking-tight leading-none">
              {t("hodReports.title")}
            </h1>
            <p className="text-slate-400 font-medium text-lg max-w-xl">
              {t("hodReports.desc")}
            </p>
          </div>
          <div className="flex items-center gap-3 bg-white/60 backdrop-blur-xl p-2 rounded-2xl border border-white/40 shadow-sm shrink-0">
            <div className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100/50">
              <ShieldCheck className="h-4 w-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">{semLabel}</span>
            </div>
          </div>
        </div>

        {/* ── Detail Sections ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left: Teacher Breakdown */}
          <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
            <div className="p-8 border-b bg-white/50 backdrop-blur-sm flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-500/20">
                <GraduationCap className="h-5 w-5" />
              </div>
              <h3 className="text-xl font-black tracking-tight text-slate-800">{t("hodReports.staffSection")}</h3>
            </div>
            <div className="p-8 space-y-6">
              <ReportItem label={t("hodReports.fullTime")} value={stats.fullTime} total={stats.teachers} color="emerald" />
              <ReportItem label={t("hodReports.partTime")} value={stats.partTime} total={stats.teachers} color="amber" />
              <ReportItem label={t("hodReports.withDegree")} value={stats.withDegree} total={stats.teachers} color="indigo" />
              <div className="pt-4 border-t border-slate-100 grid grid-cols-3 gap-4">
                {[
                  { label: t("hodReports.totalStat"), value: stats.teachers, color: "text-slate-900" },
                  { label: t("hodReports.subjectsStat"), value: stats.subjects, color: "text-indigo-600" },
                  { label: t("hodReports.hoursStat"), value: stats.totalHours, color: "text-emerald-600" },
                ].map(m => (
                  <div key={m.label} className="text-center bg-slate-50 rounded-2xl p-3">
                    <p className={cn("text-2xl font-black", m.color)}>{m.value}</p>
                    <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mt-1">{m.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </PremiumCard>

          {/* Right: Syllabus Status */}
          <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
            <div className="p-8 border-b bg-white/50 backdrop-blur-sm flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-violet-600 text-white flex items-center justify-center shadow-lg shadow-violet-500/20">
                <ScrollText className="h-5 w-5" />
              </div>
              <h3 className="text-xl font-black tracking-tight text-slate-800">{t("hodReports.syllabiSection")}</h3>
            </div>
            <div className="p-8 space-y-6">
              <ReportItem label={t("hodReports.approved")} value={stats.syllabiApproved} total={syllabi.length || 1} color="emerald" hideTotal={syllabi.length === 0} />
              <ReportItem label={t("hodReports.pending")} value={stats.syllabiSubmitted} total={syllabi.length || 1} color="amber" hideTotal={syllabi.length === 0} />
              <ReportItem label={t("hodReports.missing")} value={stats.syllabiMissing} total={stats.teachers || 1} color="rose" />
              <div className="pt-4 border-t border-slate-100 space-y-3">
                {stats.syllabiMissing > 0 && (
                  <div className="flex items-center gap-3 p-3 bg-rose-50 rounded-2xl border border-rose-100">
                    <AlertCircle className="h-4 w-4 text-rose-500 shrink-0" />
                    <p className="text-xs font-bold text-rose-700">
                      {t("hodReports.missingAlert", { count: stats.syllabiMissing })}
                    </p>
                  </div>
                )}
                {stats.syllabiMissing === 0 && teachers.length > 0 && (
                  <div className="flex items-center gap-3 p-3 bg-emerald-50 rounded-2xl border border-emerald-100">
                    <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0" />
                    <p className="text-xs font-bold text-emerald-700">
                      {t("hodReports.allSubmitted")}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </PremiumCard>
        </div>

        {/* ── Export Suite ── */}
        <PremiumCard className="p-8 bg-slate-900 text-white border-none shadow-2xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl transition-transform group-hover:scale-150 duration-1000" />
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-10">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-indigo-500 text-white flex items-center justify-center shadow-2xl shadow-indigo-500/40">
                  <FileSpreadsheet className="h-7 w-7" />
                </div>
                <div>
                  <h3 className="text-2xl font-black tracking-tight">{t("hodReports.exportTitle")}</h3>
                  <p className="text-indigo-400/70 text-xs font-black uppercase tracking-widest mt-1">Department Reporting Suite</p>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <ExportButton label={t("hodReports.exportTeachers")} icon={Users} onClick={() => setActiveExport("teachers")} />
              <ExportButton label={t("hodReports.exportLoads")} icon={BookOpen} onClick={() => setActiveExport("loads")} />
              <ExportButton label={t("hodReports.exportSyllabi")} icon={ScrollText} onClick={() => setActiveExport("syllabi")} />
              <ExportButton label={t("hodReports.exportAttendance")} icon={TrendingUp} onClick={() => setActiveExport("attendance")} />
            </div>
          </div>
        </PremiumCard>

      </div>

      {/* ── Export Dialogs ── */}
      <TeachersExportDialog
        isOpen={activeExport === "teachers"}
        onClose={() => setActiveExport(null)}
        teachers={teachers as any[]}
        departmentId={departmentId ?? ""}
      />
      <LoadsExportDialog
        isOpen={activeExport === "loads"}
        onClose={() => setActiveExport(null)}
        teacherIds={teacherIds}
        departmentId={departmentId ?? ""}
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

function ReportItem({ label, value, total, color, hideTotal }: any) {
  const percentage = total ? Math.min(100, Math.round(((value ?? 0) / total) * 100)) : 0;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-black text-slate-600 tracking-tight">{label}</span>
        <div className="flex items-center gap-2">
          <span className="text-sm font-black text-slate-900 tabular-nums">{value ?? 0}</span>
          {!hideTotal && <span className="text-[10px] font-bold text-slate-300">/ {total}</span>}
        </div>
      </div>
      <div className="h-2 w-full bg-slate-50 rounded-full overflow-hidden border border-slate-100">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${hideTotal ? 100 : percentage}%` }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className={cn(
            "h-full rounded-full",
            color === "emerald" ? "bg-emerald-500" :
            color === "rose" ? "bg-rose-500" :
            color === "amber" ? "bg-amber-500" :
            "bg-indigo-500"
          )}
        />
      </div>
    </div>
  );
}

function ExportButton({ label, icon: Icon, onClick }: any) {
  return (
    <button
      onClick={onClick}
      className="flex items-center justify-between p-5 rounded-2xl bg-white/5 hover:bg-white/10 transition-all border border-white/5 group/btn"
    >
      <div className="flex items-center gap-4">
        <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center group-hover/btn:bg-indigo-500/20 group-hover/btn:scale-110 transition-all">
          <Icon className="h-5 w-5 text-indigo-400" />
        </div>
        <span className="text-sm font-black text-indigo-100/80 group-hover/btn:text-white transition-colors">{label}</span>
      </div>
      <ChevronRight className="h-4 w-4 text-white/20 group-hover/btn:text-white transition-colors" />
    </button>
  );
}

// ── Column toggle chip ───────────────────────────────────────────────────────

function ColChip({ col, selected, onToggle }: { col: { key: string; label: string }; selected: boolean; onToggle: () => void }) {
  return (
    <div
      onClick={onToggle}
      className={cn(
        "flex items-center gap-2.5 p-3 rounded-2xl border transition-all cursor-pointer select-none",
        selected ? "bg-indigo-600 border-indigo-600 text-white shadow-md" : "bg-white border-slate-100 text-slate-600 hover:bg-slate-50"
      )}
    >
      <Checkbox
        checked={selected}
        onCheckedChange={() => {}}
        className={cn("rounded-md border-slate-300 shrink-0", selected && "border-white bg-white data-[state=checked]:bg-white data-[state=checked]:text-indigo-600")}
      />
      <span className="text-[10px] font-black uppercase tracking-tighter">{col.label}</span>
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
    <ExportDialogShell isOpen={isOpen} onClose={onClose} title={t("hodReports.exportTeachers")} icon={Users} color="bg-indigo-600">
      <div className="p-8 space-y-6 max-h-[55vh] overflow-y-auto">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="h-4 w-4 text-indigo-600" />
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t("hodReports.columnsLabel")}</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {TEACHER_COLS.map(col => (
            <ColChip key={col.key} col={col} selected={selected.includes(col.key)} onToggle={() => toggle(col.key)} />
          ))}
        </div>
        <p className="text-[11px] font-bold text-slate-400">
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
      const { data, error } = await supabase.from("teacher_loads")
        .select("teacher_id, hours_per_week, lecture_hours, seminar_hours, lab_hours, teacher:profiles(first_name, last_name), subject:subjects(name_tg, code), group:groups(name)")
        .eq("semester_id", effectiveSem)
        .in("teacher_id", teacherIds)
        .is("deleted_at", null);
      if (error) throw error;
      if (!data?.length) { toast.error(t("hodReports.noDataForSemester")); return; }

      const rows = data.map((l: any) => {
        const row: Record<string, any> = {};
        if (selected.includes("teacher"))  row[t("hodReports.colTeacher")]     = `${l.teacher?.last_name ?? ""} ${l.teacher?.first_name ?? ""}`.trim() || "—";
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
    <ExportDialogShell isOpen={isOpen} onClose={onClose} title={t("hodReports.exportLoads")} icon={BookOpen} color="bg-violet-600">
      <div className="p-8 space-y-6 max-h-[55vh] overflow-y-auto">
        <div className="space-y-3">
          <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">{t("hodReports.semesterLabel")}</Label>
          <Select value={effectiveSem} onValueChange={setSemesterId}>
            <SelectTrigger className="h-12 rounded-2xl bg-slate-50 border-none font-bold text-sm">
              <SelectValue placeholder={t("hodReports.selectSemester")} />
            </SelectTrigger>
            <SelectContent className="rounded-2xl shadow-2xl border-none">
              {semesters.map((s: any) => (
                <SelectItem key={s.id} value={s.id} className="font-bold rounded-xl py-3">
                  {s.academic_year?.name} — {s.type === "autumn" ? t("semesterType.autumn") : t("semesterType.spring")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <div className="flex items-center gap-2 mb-3">
            <FileSpreadsheet className="h-4 w-4 text-violet-600" />
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t("hodReports.columnsLabel")}</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {LOADS_COLS.map(col => (
              <ColChip key={col.key} col={col} selected={selected.includes(col.key)} onToggle={() => toggle(col.key)} />
            ))}
          </div>
        </div>
        <p className="text-[11px] font-bold text-slate-400">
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
    <ExportDialogShell isOpen={isOpen} onClose={onClose} title={t("hodReports.exportSyllabi")} icon={ScrollText} color="bg-emerald-600">
      <div className="p-8 space-y-6 max-h-[55vh] overflow-y-auto">
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: t("hodReports.syllabiApproveLabel"), value: approved, color: "bg-emerald-50 text-emerald-700 border-emerald-100" },
            { label: t("hodReports.syllabiPendingLabel"), value: submitted, color: "bg-amber-50 text-amber-700 border-amber-100" },
            { label: t("hodReports.syllabiMissingLabel"), value: missing, color: "bg-rose-50 text-rose-700 border-rose-100" },
          ].map(m => (
            <div key={m.label} className={cn("text-center p-4 rounded-2xl border", m.color)}>
              <p className="text-2xl font-black">{m.value}</p>
              <p className="text-[9px] font-black uppercase tracking-widest mt-1">{m.label}</p>
            </div>
          ))}
        </div>
        <div>
          <div className="flex items-center gap-2 mb-3">
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t("hodReports.columnsLabel")}</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {SYLLABI_COLS.map(col => (
              <ColChip key={col.key} col={col} selected={selected.includes(col.key)} onToggle={() => toggle(col.key)} />
            ))}
          </div>
        </div>
        <p className="text-[11px] font-bold text-slate-400">
          {t("hodReports.syllabiCount", { count: syllabi.length, cols: selected.length })}
        </p>
      </div>
      <ExportFooter onClose={onClose} onExport={handleExport} exporting={exporting} disabled={selected.length === 0} />
    </ExportDialogShell>
  );
}

// ── Shared Dialog Shell ──────────────────────────────────────────────────────

function ExportDialogShell({ isOpen, onClose, title, icon: Icon, color, children }: any) {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-lg rounded-[40px] border-none shadow-2xl p-0 overflow-hidden bg-white">
        <div className={cn("p-10 text-white relative", color)}>
          <div className="absolute top-0 right-0 w-48 h-48 bg-white/10 rounded-full blur-3xl -mr-24 -mt-24" />
          <div className="relative z-10 flex items-center gap-5">
            <div className="w-14 h-14 rounded-[24px] bg-white/20 backdrop-blur-md flex items-center justify-center shadow-2xl shadow-black/20">
              <Icon className="h-7 w-7 text-white" />
            </div>
            <DialogTitle className="text-3xl font-black tracking-tight leading-none text-white">{title}</DialogTitle>
          </div>
        </div>
        {children}
      </DialogContent>
    </Dialog>
  );
}

function ExportFooter({ onClose, onExport, exporting, disabled }: any) {
  const { t } = useTranslation();
  return (
    <div className="p-8 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-4">
      <Button variant="ghost" onClick={onClose} className="h-12 px-8 rounded-[20px] font-bold text-slate-500">
        {t("hodReports.cancelBtn")}
      </Button>
      <Button
        onClick={onExport}
        disabled={exporting || disabled}
        className="h-12 px-10 rounded-[20px] bg-slate-900 hover:bg-black text-white font-black text-sm border-none gap-3 shadow-xl shadow-black/10 disabled:opacity-40"
      >
        {exporting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Download className="h-5 w-5" />}
        {t("hodReports.downloadBtn")}
      </Button>
    </div>
  );
}
