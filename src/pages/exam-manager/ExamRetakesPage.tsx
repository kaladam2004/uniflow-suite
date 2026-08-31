import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  RotateCcw, Plus, Pencil, Search, X,
  Calendar, Clock, Building2, Loader2, Check, Target, AlertTriangle, Archive, ChevronRight,
  Users, ArrowRight,
} from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { logAudit } from "@/lib/auditLog";

// This page is a filtered view of the same exams registry as ExamSessionsPage —
// only the escalation sessions (retake1/retake2/commission). Labels/tones copied
// verbatim from ExamSessionsPage.tsx to keep the two pages visually identical.
const SESSION_LABELS: Record<string, string> = {
  retake1: "Такрорӣ-1",
  retake2: "Такрорӣ-2",
  commission: "Комиссия",
};

const SESSION_TONES: Record<string, string> = {
  retake1: "info",
  retake2: "warn",
  commission: "rose",
};

// Real exam_status enum values only — draft/scheduled/active/completed/archived.
// 'retake' is a legacy enum member unused by any current workflow (retake-ness
// is conveyed by `session`, not `status`) and is intentionally not offered here.
const STATUS_LABELS: Record<string, string> = {
  draft: "Лоиҳа",
  scheduled: "Банақша гирифташуда",
  active: "Ҷараён дорад",
  completed: "Тамомшуда",
  archived: "Бойгонӣ",
};

const STATUS_TONES: Record<string, string> = {
  draft: "neutral",
  scheduled: "info",
  active: "warn",
  completed: "success",
  archived: "neutral",
};

const TONE_STYLES: Record<string, { color: string; bg: string }> = {
  info: { color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
  success: { color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
  warn: { color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
  rose: { color: "hsl(346 72% 42%)", bg: "hsl(346 78% 52% / 0.12)" },
  violet: { color: "hsl(263 76% 52%)", bg: "hsl(263 80% 60% / 0.12)" },
  neutral: { color: "hsl(var(--muted-foreground))", bg: "hsl(var(--muted))" },
};

const tone = (t: string) => TONE_STYLES[t] ?? TONE_STYLES.neutral;

// Next status a manager can move an exam to, in order.
const NEXT_STATUS: Record<string, string | null> = {
  draft: "scheduled",
  scheduled: "active",
  active: "completed",
  completed: "archived",
  archived: null,
};

type ExamForm = {
  subject_id: string;
  group_id: string;
  semester_id: string;
  examiner_id: string;
  classroom_id: string;
  exam_date: string; // yyyy-MM-ddTHH:mm (datetime-local)
  duration_minutes: string;
  session: string;
  notes: string;
};

// Default session for a NEW row is retake2 (not "regular" — this page is
// specifically for escalation). Editing an existing retake1 row overrides
// this from the row's own session, so it stays retake1 unless the manager
// explicitly escalates it via the Select.
const EMPTY_FORM: ExamForm = {
  subject_id: "",
  group_id: "",
  semester_id: "",
  examiner_id: "",
  classroom_id: "",
  exam_date: "",
  duration_minutes: "90",
  session: "retake2",
  notes: "",
};

export default function ExamRetakesPage() {
  const { hasAnyRole, user } = useAuth();
  const canManage = hasAnyRole(["super_admin", "exam_manager"]);
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [sessionFilter, setSessionFilter] = useState("all");
  const [onlyNeedsClassroom, setOnlyNeedsClassroom] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRow, setEditRow] = useState<any | null>(null);
  const [form, setForm] = useState<ExamForm>(EMPTY_FORM);
  const [conflictWarning, setConflictWarning] = useState<string | null>(null);
  const [checkingConflict, setCheckingConflict] = useState(false);

  const { data: exams = [], isLoading } = useQuery({
    queryKey: ["exam-retakes", sessionFilter],
    queryFn: async () => {
      let q = supabase
        .from("exams")
        .select("id, semester_id, subject_id, group_id, examiner_id, classroom_id, exam_date, duration_minutes, session, status, is_published, notes, group:groups(name), subject:subjects(name_tg, code), classroom:classrooms(building, number)")
        .in("session", ["retake1", "retake2", "commission"])
        .order("exam_date", { ascending: false });
      if (sessionFilter !== "all") q = q.eq("session", sessionFilter as any);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  // There's no stored link from a retake exam back to the original exam that
  // produced it (the auto-retake trigger only copies subject/group/semester).
  // But UNIQUE(semester_id, subject_id, group_id, session) means there's at
  // most one exam per triple+session, so the "parent" is reconstructable:
  // retake1's parent is the 'regular' exam with the same triple, retake2's
  // parent is the 'retake1' exam with the same triple. This lets us show a
  // real "N донишҷӯи қарздор" count per row instead of a bare session label.
  const { data: parentFailCounts = new Map<string, number>() } = useQuery({
    queryKey: ["exam-retake-parent-fails", (exams as any[]).map((e) => e.id).join(",")],
    enabled: (exams as any[]).length > 0,
    queryFn: async () => {
      const triples = (exams as any[])
        .filter((e) => e.session === "retake1" || e.session === "retake2")
        .map((e) => ({ id: e.id, subject_id: e.subject_id, group_id: e.group_id, semester_id: e.semester_id, parentSession: e.session === "retake1" ? "regular" : "retake1" }));
      if (!triples.length) return new Map<string, number>();

      const { data: parents } = await supabase
        .from("exams")
        .select("id, subject_id, group_id, semester_id, session")
        .in("session", ["regular", "retake1"]);

      const parentIdByTriple = new Map<string, string>();
      for (const p of (parents ?? []) as any[]) {
        parentIdByTriple.set(`${p.subject_id}|${p.group_id}|${p.semester_id}|${p.session}`, p.id);
      }

      const parentIds = triples
        .map((t) => parentIdByTriple.get(`${t.subject_id}|${t.group_id}|${t.semester_id}|${t.parentSession}`))
        .filter((id): id is string => !!id);
      if (!parentIds.length) return new Map<string, number>();

      const { data: results } = await supabase
        .from("exam_results")
        .select("exam_id, score, is_absent")
        .in("exam_id", [...new Set(parentIds)]);

      const failCountByParent = new Map<string, number>();
      for (const r of (results ?? []) as any[]) {
        if (r.score != null && r.score < 50 && !r.is_absent) {
          failCountByParent.set(r.exam_id, (failCountByParent.get(r.exam_id) ?? 0) + 1);
        }
      }

      const out = new Map<string, number>();
      for (const t of triples) {
        const parentId = parentIdByTriple.get(`${t.subject_id}|${t.group_id}|${t.semester_id}|${t.parentSession}`);
        if (parentId != null && failCountByParent.has(parentId)) {
          out.set(t.id, failCountByParent.get(parentId)!);
        }
      }
      return out;
    },
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects-list"],
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id, name_tg, code").is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });

  const { data: groups = [] } = useQuery({
    queryKey: ["groups-list"],
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name").is("deleted_at", null).eq("is_active", true).order("name");
      return data ?? [];
    },
  });

  const { data: semesters = [] } = useQuery({
    queryKey: ["semesters-list"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type, start_date, end_date, is_current, exam_start, exam_end").order("start_date", { ascending: false });
      return data ?? [];
    },
  });

  const { data: classrooms = [] } = useQuery({
    queryKey: ["classrooms-list-exam"],
    queryFn: async () => {
      const { data } = await supabase.from("classrooms").select("id, building, number, capacity").is("deleted_at", null).eq("is_active", true).order("building").order("number");
      return data ?? [];
    },
  });

  // Examiner candidates: teachers with a real teacher_loads assignment for the
  // chosen subject+group+semester (the correct source of truth for "who
  // actually teaches this"). Falls back to the full teacher roster if the
  // combination has no load assignment yet (common for commission/retake exams).
  const { data: loadTeachers = [] } = useQuery({
    queryKey: ["teacher-loads-for-exam", form.subject_id, form.group_id, form.semester_id],
    enabled: !!form.subject_id && !!form.group_id,
    queryFn: async () => {
      // teacher_loads.teacher_id has no declared FK (raw "profiles.user_id" by
      // convention only), so an embedded profiles(...) select would fail —
      // resolved as a separate query, same pattern used elsewhere in this codebase.
      let q = supabase
        .from("teacher_loads")
        .select("teacher_id")
        .eq("subject_id", form.subject_id)
        .eq("group_id", form.group_id)
        .is("deleted_at", null);
      if (form.semester_id) q = q.eq("semester_id", form.semester_id);
      const { data, error } = await q;
      if (error) return [];
      const teacherIds = [...new Set((data ?? []).map((r: any) => r.teacher_id))];
      if (!teacherIds.length) return [];
      const { data: profs } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", teacherIds);
      const profMap = new Map((profs ?? []).map((p: any) => [p.user_id, p]));
      return teacherIds.map((id) => ({ teacher_id: id, profile: profMap.get(id) ?? null }));
    },
  });

  const { data: allTeachers = [] } = useQuery({
    queryKey: ["all-teachers-for-exam"],
    queryFn: async () => {
      const { data: roleRows } = await supabase.from("user_roles").select("user_id").eq("role", "teacher").is("revoked_at", null);
      const userIds = [...new Set((roleRows ?? []).map((r: any) => r.user_id).filter(Boolean))];
      if (!userIds.length) return [];
      const { data } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds);
      return (data ?? []).map((p: any) => ({ teacher_id: p.user_id, profile: p }));
    },
  });

  const examinerOptions = loadTeachers.length > 0 ? loadTeachers : allTeachers;

  const checkConflict = async (f: ExamForm, excludeId?: string): Promise<string | null> => {
    if (!f.exam_date || !f.duration_minutes) return null;
    const start = new Date(f.exam_date);
    const end = new Date(start.getTime() + Number(f.duration_minutes) * 60000);
    let q = supabase
      .from("exams")
      .select("id, exam_date, duration_minutes, classroom_id, examiner_id, status")
      .neq("status", "archived");
    if (excludeId) q = q.neq("id", excludeId);
    const { data } = await q;
    for (const e of (data ?? []) as any[]) {
      const eStart = new Date(e.exam_date);
      const eEnd = new Date(eStart.getTime() + e.duration_minutes * 60000);
      const overlaps = start < eEnd && eStart < end;
      if (!overlaps) continue;
      if (f.classroom_id && e.classroom_id === f.classroom_id) {
        return `Ин толор дар ${format(eStart, "dd.MM.yyyy HH:mm")} аллакай банд аст`;
      }
      if (f.examiner_id && e.examiner_id === f.examiner_id) {
        return `Ин имтиҳонсанҷ дар ${format(eStart, "dd.MM.yyyy HH:mm")} дар имтиҳони дигар банд аст`;
      }
    }
    return null;
  };

  const upsert = useMutation({
    mutationFn: async (f: ExamForm & { id?: string }) => {
      const payload: any = {
        subject_id: f.subject_id,
        group_id: f.group_id,
        semester_id: f.semester_id,
        examiner_id: f.examiner_id,
        classroom_id: f.classroom_id || null,
        exam_date: f.exam_date ? new Date(f.exam_date).toISOString() : null,
        duration_minutes: Number(f.duration_minutes) || 90,
        session: f.session as any,
        notes: f.notes || null,
      };
      if (f.id) {
        const { error } = await supabase.from("exams").update(payload).eq("id", f.id);
        if (error) throw error;
        await logAudit({ action: "exam.updated", resource_type: "exams", resource_id: f.id, details: payload, user_id: user?.id });
      } else {
        payload.status = "draft";
        const { data, error } = await supabase.from("exams").insert(payload).select("id").single();
        if (error) throw error;
        await logAudit({ action: "exam.created", resource_type: "exams", resource_id: data?.id, details: payload, user_id: user?.id });
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["exam-retakes"] });
      toast.success(editRow ? "Имтиҳон навсозӣ шуд" : "Имтиҳон илова шуд");
      closeDialog();
    },
    onError: (e: any) => {
      if (e?.code === "23P01" || /банд аст/.test(e?.message ?? "")) {
        toast.error(e.message);
      } else {
        toast.error(e.message ?? "Хатои номаълум");
      }
    },
  });

  const changeStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("exams").update({ status: status as any }).eq("id", id);
      if (error) throw error;
      await logAudit({ action: `exam.status.${status}`, resource_type: "exams", resource_id: id, details: { status }, user_id: user?.id });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["exam-retakes"] });
      toast.success("Ҳолат иваз шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const openCreate = () => {
    if (!canManage) return;
    setEditRow(null);
    setForm({ ...EMPTY_FORM, semester_id: (semesters as any[]).find((s) => s.is_current)?.id ?? "" });
    setConflictWarning(null);
    setDialogOpen(true);
  };

  const openEdit = (exam: any, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canManage) return;
    setEditRow(exam);
    setForm({
      subject_id: exam.subject_id ?? "",
      group_id: exam.group_id ?? "",
      semester_id: exam.semester_id ?? "",
      examiner_id: exam.examiner_id ?? "",
      classroom_id: exam.classroom_id ?? "",
      exam_date: exam.exam_date ? format(new Date(exam.exam_date), "yyyy-MM-dd'T'HH:mm") : "",
      duration_minutes: String(exam.duration_minutes ?? 90),
      // Keep the row's own session (e.g. auto-generated retake1) unless the
      // manager explicitly escalates it via the Select below.
      session: exam.session ?? "retake1",
      notes: exam.notes ?? "",
    });
    setConflictWarning(null);
    setDialogOpen(true);
  };

  // "Escalate" is the same edit flow as openEdit, but pre-sets the session one
  // step further along the retake1 -> retake2 -> commission chain and makes
  // the intent explicit via its own labeled button, instead of relying on the
  // manager to notice a generic pencil icon opens a session dropdown.
  const ESCALATE_TO: Record<string, string | undefined> = { retake1: "retake2", retake2: "commission" };
  const openEscalate = (exam: any, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canManage) return;
    const nextSession = ESCALATE_TO[exam.session];
    if (!nextSession) return;
    setEditRow(exam);
    setForm({
      subject_id: exam.subject_id ?? "",
      group_id: exam.group_id ?? "",
      semester_id: exam.semester_id ?? "",
      examiner_id: exam.examiner_id ?? "",
      classroom_id: exam.classroom_id ?? "",
      exam_date: exam.exam_date ? format(new Date(exam.exam_date), "yyyy-MM-dd'T'HH:mm") : "",
      duration_minutes: String(exam.duration_minutes ?? 90),
      session: nextSession,
      notes: exam.notes ?? "",
    });
    setConflictWarning(null);
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditRow(null);
    setForm(EMPTY_FORM);
    setConflictWarning(null);
  };

  const setF = (k: keyof ExamForm, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const handleSubmit = async () => {
    if (!canManage) return;
    setCheckingConflict(true);
    const warning = await checkConflict(form, editRow?.id);
    setCheckingConflict(false);
    setConflictWarning(warning);
    if (warning) return; // block submit on a detected conflict; the DB trigger is the hard backstop either way
    upsert.mutate({ ...form, id: editRow?.id });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (exams as any[]).filter((e) => {
      const matchesSearch = !q || `${(e.subject as any)?.name_tg ?? ""} ${(e.group as any)?.name ?? ""}`.toLowerCase().includes(q);
      const matchesClassroom = !onlyNeedsClassroom || (e.session === "retake1" && !e.classroom_id);
      return matchesSearch && matchesClassroom;
    });
  }, [exams, search, onlyNeedsClassroom]);

  const stats = useMemo(() => {
    const counts: Record<string, number> = { retake1: 0, retake2: 0, commission: 0 };
    let needsClassroom = 0;
    for (const e of exams as any[]) {
      counts[e.session] = (counts[e.session] ?? 0) + 1;
      if (e.session === "retake1" && !e.classroom_id) needsClassroom++;
    }
    return { ...counts, needsClassroom };
  }, [exams]);

  const displayTitle = (e: any) => `${e.subject?.name_tg ?? "—"} — ${e.group?.name ?? "—"}`;

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Имтиҳонҳои такрорӣ</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Идоракунии сесияҳои такрорӣ ва комиссия барои донишҷӯёни қарздор</p>
        </div>
        {canManage && (
          <Button onClick={openCreate} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
            <Plus className="h-3.5 w-3.5" />
            Сессияи дастӣ (Такрорӣ-2 / Комиссия)
          </Button>
        )}
      </div>

      {/* Workflow explainer */}
      <div className="flex items-center gap-2 p-4 rounded-2xl flex-wrap" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        {[
          { label: "Имтиҳони асосӣ", desc: "бал < 50", tone: "neutral" },
          { label: "Такрорӣ-1", desc: "худкор, +7 рӯз", tone: "info" },
          { label: "Такрорӣ-2", desc: "дастӣ", tone: "warn" },
          { label: "Комиссия", desc: "дастӣ", tone: "rose" },
        ].map((step, i, arr) => {
          const t = tone(step.tone);
          return (
            <div key={step.label} className="flex items-center gap-2">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl" style={{ background: t.bg }}>
                <span className="text-[11.5px] font-bold" style={{ color: t.color }}>{step.label}</span>
                <span className="text-[10px]" style={{ color: t.color }}>{step.desc}</span>
              </div>
              {i < arr.length - 1 && <ArrowRight className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />}
            </div>
          );
        })}
        <span className="text-[11.5px] ml-1" style={{ color: "hsl(var(--muted-foreground))" }}>
          — агар донишҷӯ дар як зина боз ноком шавад, шуморо ба зинаи навбатӣ гузаронед (тугмаи «Ба …» дар рӯйхати поён).
        </span>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {Object.entries(SESSION_LABELS).map(([key, label]) => {
          const t = tone(SESSION_TONES[key]);
          return (
            <div key={key} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: t.bg }}>
                <Target style={{ width: 16, height: 16, color: t.color }} strokeWidth={2} />
              </div>
              <div>
                <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>
                  {isLoading ? <Skeleton className="h-5 w-8" /> : stats[key] ?? 0}
                </p>
                <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</p>
              </div>
            </div>
          );
        })}
        <button
          type="button"
          onClick={() => setOnlyNeedsClassroom((v) => !v)}
          className="flex items-center gap-3 p-4 rounded-2xl text-left transition-colors"
          style={{
            background: onlyNeedsClassroom ? "hsl(38 92% 50% / 0.08)" : "hsl(var(--card))",
            border: onlyNeedsClassroom ? "1px solid hsl(38 84% 38% / 0.4)" : "1px solid hsl(var(--border))",
          }}
        >
          <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "hsl(38 92% 50% / 0.12)" }}>
            <AlertTriangle style={{ width: 16, height: 16, color: "hsl(38 84% 38%)" }} strokeWidth={2} />
          </div>
          <div>
            <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>
              {isLoading ? <Skeleton className="h-5 w-8" /> : stats.needsClassroom}
            </p>
            <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Ниёз ба таъини толор</p>
          </div>
        </button>
      </div>

      {/* List */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <RotateCcw className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            Рӯйхати имтиҳонҳо
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{filtered.length}</span>
          </h3>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <div className="flex items-center gap-2 p-1.5 rounded-xl w-full sm:w-[220px]" style={{ background: "hsl(var(--muted)/0.4)", border: "1px solid hsl(var(--border))" }}>
              <Search className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
              <input
                type="text"
                placeholder="Фан, гурӯҳ..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full h-6 text-[12.5px] bg-transparent border-0 outline-none"
                style={{ color: "hsl(var(--foreground))" }}
              />
              {search && (
                <button type="button" onClick={() => setSearch("")} className="flex items-center flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <Select value={sessionFilter} onValueChange={setSessionFilter}>
              <SelectTrigger className="h-9 w-full sm:w-[170px] rounded-xl text-[12.5px]">
                <SelectValue placeholder="Ҳама навъ" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Ҳама навъ</SelectItem>
                {Object.entries(SESSION_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {isLoading ? (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="px-5 py-3.5">
                <Skeleton className="h-10 w-full" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <RotateCcw className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Имтиҳонҳо ёфт нашуданд</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {filtered.map((exam: any) => {
              const sTone = tone(SESSION_TONES[exam.session]);
              const stTone = tone(STATUS_TONES[exam.status]);
              const next = NEXT_STATUS[exam.status];
              const needsClassroom = exam.session === "retake1" && !exam.classroom_id;
              const failCount = parentFailCounts.get(exam.id);
              const escalateTarget = ESCALATE_TO[exam.session];
              return (
                <div
                  key={exam.id}
                  className="group flex items-center gap-3.5 px-5 py-3.5 transition-colors flex-wrap"
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                >
                  <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: sTone.bg }}>
                    <RotateCcw style={{ width: 16, height: 16, color: sTone.color }} strokeWidth={2} />
                  </div>

                  <div className="min-w-[160px]">
                    <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{displayTitle(exam)}</p>
                    <p className="text-[10.5px] font-semibold tracking-wide flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {(exam.subject as any)?.code ?? "—"}
                      {failCount != null && (
                        <span className="inline-flex items-center gap-1" style={{ color: "hsl(346 72% 42%)" }}>
                          · <Users className="h-2.5 w-2.5" /> {failCount} донишҷӯи қарздор
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="hidden md:flex flex-col">
                    <div className="flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                      <Calendar className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                      {exam.exam_date ? format(new Date(exam.exam_date), "dd.MM.yyyy HH:mm") : "—"}
                    </div>
                    <div className="flex items-center gap-1.5 text-[10.5px] font-medium mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <Clock className="h-2.5 w-2.5" />
                      {exam.duration_minutes} дақ.
                    </div>
                  </div>

                  <div
                    className="hidden lg:flex items-center gap-1.5 text-[12px] font-semibold"
                    style={{ color: needsClassroom ? "hsl(38 84% 38%)" : "hsl(var(--muted-foreground))" }}
                  >
                    <Building2 className="h-3.5 w-3.5" style={{ color: needsClassroom ? "hsl(38 84% 38%)" : "hsl(var(--muted-foreground))" }} />
                    {exam.classroom ? `${(exam.classroom as any).building}-${(exam.classroom as any).number}` : "Толор таъин нашуд"}
                  </div>

                  <div className="flex items-center gap-2 ml-auto">
                    {needsClassroom && (
                      <Badge className="font-semibold rounded-lg text-[10px] border-0 flex items-center gap-1" style={{ background: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)" }}>
                        <AlertTriangle className="h-2.5 w-2.5" />
                        Ниёз ба толор
                      </Badge>
                    )}
                    <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: sTone.bg, color: sTone.color }}>
                      {SESSION_LABELS[exam.session] ?? exam.session}
                    </Badge>
                    <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: stTone.bg, color: stTone.color }}>
                      {STATUS_LABELS[exam.status] ?? exam.status}
                    </Badge>
                    {canManage && (
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {escalateTarget && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 rounded-lg text-[10.5px] px-2.5"
                            style={{ color: "hsl(346 72% 42%)", borderColor: "hsl(346 78% 52% / 0.3)" }}
                            onClick={(e) => openEscalate(exam, e)}
                          >
                            <ArrowRight className="h-3 w-3 mr-1" />
                            Ба {SESSION_LABELS[escalateTarget]}
                          </Button>
                        )}
                        {next && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 rounded-lg text-[10.5px] px-2.5"
                            disabled={changeStatus.isPending}
                            onClick={() => changeStatus.mutate({ id: exam.id, status: next })}
                          >
                            {next === "archived" ? <Archive className="h-3 w-3 mr-1" /> : <ChevronRight className="h-3 w-3 mr-1" />}
                            {STATUS_LABELS[next]}
                          </Button>
                        )}
                        <Button size="icon" variant="ghost" onClick={(e) => openEdit(exam, e)} className="h-8 w-8 rounded-lg">
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Help note */}
      <div className="flex gap-3 p-4 rounded-2xl" style={{ background: "hsl(217 91% 60% / 0.06)", border: "1px solid hsl(217 91% 60% / 0.15)" }}>
        <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "hsl(217 91% 60% / 0.12)" }}>
          <AlertTriangle className="h-4 w-4" style={{ color: "hsl(217 80% 48%)" }} />
        </div>
        <div className="flex-1">
          <p className="text-[13px] font-bold" style={{ color: "hsl(217 80% 48%)" }}>Диққати махсус</p>
          <p className="text-[12px] mt-0.5 leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
            Сатрҳои «Такрорӣ-1» бо баҳои паст ба таври худкор аз системаи баҳогузорӣ сохта мешаванд, аммо толор таъин намешавад — онҳоро дар боло бо тегҳои «Ниёз ба толор» пайдо карда, толору (дар сурати зарурат) имтиҳонсанҷи навро таъин кунед.
            Ҳайати комиссия (раис/котиб/аъзо) дар ин ҷо танзим намешавад — барои имтиҳонҳои навъи «Комиссия» ба саҳифаи ҳайати комиссия гузаред.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="h-7 mt-2 rounded-lg text-[11px] gap-1"
            onClick={() => navigate("/exam-manager/proctors")}
          >
            <Users className="h-3 w-3" />
            Ҳайати комиссия
            <ArrowRight className="h-3 w-3" />
          </Button>
        </div>
      </div>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={(v) => !v && closeDialog()}>
        <DialogContent className="max-w-xl rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(217 91% 60% / 0.12)" }}>
                {editRow ? <Pencil className="h-5 w-5" style={{ color: "hsl(217 80% 48%)" }} /> : <Plus className="h-5 w-5" style={{ color: "hsl(217 80% 48%)" }} />}
              </div>
              <DialogTitle className="text-[15px] font-bold">{editRow ? "Таҳрири имтиҳон" : "Имтиҳони такрории нав"}</DialogTitle>
            </div>
          </DialogHeader>

          <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Фан <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Select value={form.subject_id} onValueChange={(v) => setF("subject_id", v)}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Интихоб…" /></SelectTrigger>
                  <SelectContent className="max-h-[300px]">
                    {(subjects as any[]).map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Гурӯҳ <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Select value={form.group_id} onValueChange={(v) => setF("group_id", v)}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Интихоб…" /></SelectTrigger>
                  <SelectContent>
                    {(groups as any[]).map((g) => (
                      <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Семестр <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Select value={form.semester_id} onValueChange={(v) => setF("semester_id", v)}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Интихоб…" /></SelectTrigger>
                  <SelectContent>
                    {(semesters as any[]).map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.type === "autumn" ? "Тирамоҳ" : s.type === "spring" ? "Баҳор" : s.type} {new Date(s.start_date).getFullYear()}{s.is_current ? " · ҷорӣ" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Навъи сесия</Label>
                <Select value={form.session} onValueChange={(v) => setF("session", v)}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(SESSION_LABELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Имтиҳонсанҷ <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Select value={form.examiner_id} onValueChange={(v) => setF("examiner_id", v)} disabled={!form.subject_id || !form.group_id}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder={!form.subject_id || !form.group_id ? "Аввал фан ва гурӯҳ" : "Интихоб…"} /></SelectTrigger>
                  <SelectContent className="max-h-[300px]">
                    {(examinerOptions as any[]).map((t) => (
                      <SelectItem key={t.teacher_id} value={t.teacher_id}>
                        {t.profile?.last_name} {t.profile?.first_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {form.subject_id && form.group_id && loadTeachers.length === 0 && (
                  <p className="text-[10.5px]" style={{ color: "hsl(38 84% 38%)" }}>Барои ин фан/гурӯҳ сарбории муаллим ёфт нашуд — рӯйхати пурраи омӯзгорон нишон дода мешавад</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Толор</Label>
                <Select value={form.classroom_id} onValueChange={(v) => setF("classroom_id", v)}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Интихоб…" /></SelectTrigger>
                  <SelectContent className="max-h-[300px]">
                    {(classrooms as any[]).map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.building}-{c.number} ({c.capacity} ҷой)</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Сана ва вақт</Label>
                <Input type="datetime-local" value={form.exam_date} onChange={(e) => setF("exam_date", e.target.value)} className="h-10 rounded-xl text-[13px]" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Давомнокӣ (дақиқа)</Label>
                <Input type="number" min={15} step={15} value={form.duration_minutes} onChange={(e) => setF("duration_minutes", e.target.value)} className="h-10 rounded-xl text-[13px]" />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Қайд (ихтиёрӣ)</Label>
              <Input value={form.notes} onChange={(e) => setF("notes", e.target.value)} className="h-10 rounded-xl text-[13px]" placeholder="Масалан: сабаби такрорӣ ё ҳайати комиссия" />
            </div>

            {conflictWarning && (
              <div className="px-4 py-3 rounded-xl flex gap-2.5" style={{ background: "hsl(0 78% 52% / 0.08)", border: "1px solid hsl(0 78% 52% / 0.25)" }}>
                <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: "hsl(0 72% 44%)" }} />
                <p className="text-[12px] leading-relaxed font-semibold" style={{ color: "hsl(0 72% 44%)" }}>{conflictWarning}</p>
              </div>
            )}
          </div>

          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={closeDialog} className="rounded-xl text-[13px]">Бекор</Button>
            <Button
              disabled={!form.subject_id || !form.group_id || !form.semester_id || !form.examiner_id || !form.exam_date || upsert.isPending || checkingConflict}
              onClick={handleSubmit}
              className="flex-1 rounded-xl text-[13px] gap-1.5"
            >
              {(upsert.isPending || checkingConflict) ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {editRow ? "Навсозӣ" : "Илова кардан"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
