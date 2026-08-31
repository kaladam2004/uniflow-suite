import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, Calendar, Clock, Building2, UserCog, Users, ShieldAlert,
  Lock, LockOpen, Save, Loader2, Check, ChevronRight, Archive, ExternalLink,
  User, GraduationCap, Eye, EyeOff, ClipboardList,
} from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { confirmDialog } from "@/lib/confirmDialog";
import { toast } from "sonner";
import { logAudit } from "@/lib/auditLog";
import { initials } from "@/lib/utils";

// Copied verbatim from ExamSessionsPage.tsx for visual consistency.
const SESSION_LABELS: Record<string, string> = {
  regular: "Асосӣ",
  retake1: "Такрорӣ-1",
  retake2: "Такрорӣ-2",
  commission: "Комиссия",
};

const SESSION_TONES: Record<string, string> = {
  regular: "violet",
  retake1: "info",
  retake2: "warn",
  commission: "rose",
};

// Real exam_status enum values only — draft/scheduled/active/completed/archived.
// 'retake' is a legacy enum member unused by any current workflow.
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

const PROCTOR_ROLE_LABELS: Record<string, string> = {
  chair: "Раиси комиссия",
  secretary: "Котиб",
  proctor: "Назоратчӣ",
};

type RowDraft = {
  score: string;
  is_absent: boolean;
  notes: string;
};

export default function ExamSessionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { hasAnyRole, user } = useAuth();
  const canManage = hasAnyRole(["super_admin", "exam_manager"]);
  const qc = useQueryClient();

  const [drafts, setDrafts] = useState<Record<string, RowDraft>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const { data: exam, isLoading: examLoading } = useQuery({
    queryKey: ["exam-session-detail", id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exams")
        .select(
          "id, semester_id, subject_id, group_id, examiner_id, classroom_id, exam_date, duration_minutes, session, status, is_published, notes, group:groups(name), subject:subjects(name_tg, code), classroom:classrooms(building, number), semester:semesters(type, start_date)"
        )
        .eq("id", id)
        .single();
      if (error) throw error;
      return data;
    },
  });

  // examiner_id has no declared FK to profiles — resolved as a separate
  // query, same pattern used elsewhere in this codebase (e.g. teacher_loads).
  const { data: examinerProfile } = useQuery({
    queryKey: ["exam-detail-examiner", exam?.examiner_id],
    enabled: !!exam?.examiner_id,
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name")
        .eq("user_id", exam!.examiner_id as string)
        .maybeSingle();
      return data;
    },
  });

  const { data: proctors = [], isLoading: proctorsLoading } = useQuery({
    queryKey: ["exam-detail-proctors", id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exam_proctors")
        .select("id, teacher_id, role, notes")
        .eq("exam_id", id as string);
      if (error) throw error;
      const rows = data ?? [];
      const teacherIds = [...new Set(rows.map((r: any) => r.teacher_id))];
      if (!teacherIds.length) return rows.map((r: any) => ({ ...r, profile: null }));
      const { data: profs } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name")
        .in("user_id", teacherIds);
      const profMap = new Map((profs ?? []).map((p: any) => [p.user_id, p]));
      return rows.map((r: any) => ({ ...r, profile: profMap.get(r.teacher_id) ?? null }));
    },
  });

  const { data: students = [], isLoading: studentsLoading } = useQuery({
    queryKey: ["exam-detail-students", exam?.group_id],
    enabled: !!exam?.group_id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select("id, student_id_number, profile:profiles(first_name, last_name, avatar_url)")
        .eq("group_id", exam!.group_id as string)
        .eq("status", "active")
        .order("student_id_number");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: results = [], isLoading: resultsLoading } = useQuery({
    queryKey: ["exam-detail-results", id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exam_results")
        .select("id, student_id, score, is_absent, absent_reason, is_locked, notes")
        .eq("exam_id", id as string);
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: nbRecords = [] } = useQuery({
    queryKey: ["exam-detail-nb", exam?.subject_id, exam?.semester_id],
    enabled: !!exam?.subject_id && !!exam?.semester_id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("nb_records")
        .select("student_id, is_nb")
        .eq("subject_id", exam!.subject_id as string)
        .eq("semester_id", exam!.semester_id as string);
      if (error) throw error;
      return data ?? [];
    },
  });

  const resultMap = useMemo(() => new Map((results as any[]).map((r) => [r.student_id, r])), [results]);
  const nbMap = useMemo(() => new Map((nbRecords as any[]).map((r) => [r.student_id, r.is_nb])), [nbRecords]);

  const roster = useMemo(() => {
    return (students as any[]).map((s) => ({
      ...s,
      result: resultMap.get(s.id) ?? null,
      isNb: nbMap.get(s.id) ?? false,
    }));
  }, [students, resultMap, nbMap]);

  const getDraft = (studentId: string): RowDraft => {
    if (drafts[studentId]) return drafts[studentId];
    const r = resultMap.get(studentId);
    return {
      score: r?.score != null ? String(r.score) : "",
      is_absent: r?.is_absent ?? false,
      notes: r?.notes ?? "",
    };
  };

  const setDraft = (studentId: string, patch: Partial<RowDraft>) => {
    setDrafts((p) => ({ ...p, [studentId]: { ...getDraft(studentId), ...patch } }));
  };

  const changeStatus = useMutation({
    mutationFn: async (nextStatus: string) => {
      const { error } = await supabase.from("exams").update({ status: nextStatus as any }).eq("id", id as string);
      if (error) throw error;
      await logAudit({ action: `exam.status.${nextStatus}`, resource_type: "exams", resource_id: id, details: { status: nextStatus }, user_id: user?.id });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["exam-session-detail", id] });
      qc.invalidateQueries({ queryKey: ["exam-sessions"] });
      toast.success("Ҳолат иваз шуд");
    },
    onError: (e: any) => toast.error(e.message ?? "Хатои номаълум"),
  });

  const togglePublish = useMutation({
    mutationFn: async (is_published: boolean) => {
      const { error } = await supabase.from("exams").update({ is_published }).eq("id", id as string);
      if (error) throw error;
      await logAudit({ action: is_published ? "exam.published" : "exam.unpublished", resource_type: "exams", resource_id: id, user_id: user?.id });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["exam-session-detail", id] });
      qc.invalidateQueries({ queryKey: ["exam-sessions"] });
    },
    onError: (e: any) => toast.error(e.message ?? "Хатои номаълум"),
  });

  const saveResult = useMutation({
    mutationFn: async ({ studentId, draft, override }: { studentId: string; draft: RowDraft; override: boolean }) => {
      const existing = resultMap.get(studentId);
      const payload: any = {
        exam_id: id,
        student_id: studentId,
        score: draft.is_absent ? null : (draft.score === "" ? null : Number(draft.score)),
        is_absent: draft.is_absent,
        notes: draft.notes || null,
        recorded_by: user?.id ?? null,
      };
      const { data, error } = await supabase
        .from("exam_results")
        .upsert(payload, { onConflict: "exam_id,student_id" })
        .select("id")
        .single();
      if (error) throw error;
      await logAudit({
        action: "exam_result.recorded",
        resource_type: "exam_results",
        resource_id: data?.id ?? existing?.id,
        details: { score: payload.score, is_absent: payload.is_absent },
        user_id: user?.id,
      });
      if (override) {
        await logAudit({
          action: "exam_result.nb_override",
          resource_type: "exam_results",
          resource_id: data?.id ?? existing?.id,
          details: { student_id: studentId, score: payload.score },
          user_id: user?.id,
        });
      }
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["exam-detail-results", id] });
      setDrafts((p) => {
        const n = { ...p };
        delete n[vars.studentId];
        return n;
      });
      toast.success("Натиҷа захира шуд");
    },
    onError: (e: any) => toast.error(e.message ?? "Хатои номаълум"),
    onSettled: () => setSavingId(null),
  });

  const handleSaveRow = async (studentId: string, isNb: boolean) => {
    const draft = getDraft(studentId);
    let override = false;
    if (isNb && !draft.is_absent) {
      const ok = await confirmDialog({
        title: "Донишҷӯ дар рӯйхати манъ (НБ) аст",
        description: "Ин донишҷӯ аз сабаби ғоибияти зиёд ба имтиҳон роҳ дода намешавад. Оё мутмаин ҳастед, ки мехоҳед барои ӯ натиҷа сабт кунед? Ин амал бо сабаби расмӣ дар журнали аудит қайд мешавад.",
        confirmText: "Ҳа, сабт кун",
        cancelText: "Бекор кардан",
      });
      if (!ok) return;
      override = true;
    }
    setSavingId(studentId);
    saveResult.mutate({ studentId, draft, override });
  };

  const lockResults = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("exam_results")
        .update({ is_locked: true, locked_at: new Date().toISOString(), locked_by: user?.id ?? null })
        .eq("exam_id", id as string);
      if (error) throw error;
      await logAudit({ action: "exam_result.locked", resource_type: "exams", resource_id: id, user_id: user?.id });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["exam-detail-results", id] });
      toast.success("Натиҷаҳо қулф карда шуданд");
    },
    onError: (e: any) => toast.error(e.message ?? "Хатои номаълум"),
  });

  const handleLock = async () => {
    const ok = await confirmDialog({
      title: "Қулф кардани натиҷаҳо",
      description: "Пас аз қулф кардан, ҳамаи натиҷаҳои сабтшудаи ин имтиҳон дигар тағйирнопазир мегарданд. Ин амалро баргардонидан душвор аст. Идома медиҳед?",
      confirmText: "Ҳа, қулф кун",
      cancelText: "Бекор кардан",
    });
    if (!ok) return;
    lockResults.mutate();
  };

  if (examLoading) {
    return (
      <div className="space-y-5 w-full">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (!exam) {
    return (
      <div className="space-y-4 w-full">
        <button
          type="button"
          onClick={() => navigate("/exam-manager/sessions")}
          className="flex items-center gap-1.5 text-[12.5px] font-semibold"
          style={{ color: "hsl(var(--muted-foreground))" }}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Ба рӯйхати сесияҳо
        </button>
        <div className="py-16 flex flex-col items-center gap-3">
          <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Имтиҳон ёфт нашуд</p>
        </div>
      </div>
    );
  }

  const sTone = tone(SESSION_TONES[exam.session as string]);
  const stTone = tone(STATUS_TONES[exam.status as string]);
  const next = NEXT_STATUS[exam.status as string];
  const title = `${(exam.subject as any)?.name_tg ?? "—"} — ${(exam.group as any)?.name ?? "—"}`;

  return (
    <div className="space-y-5 w-full">
      {/* Back link */}
      <button
        type="button"
        onClick={() => navigate("/exam-manager/sessions")}
        className="flex items-center gap-1.5 text-[12.5px] font-semibold"
        style={{ color: "hsl(var(--muted-foreground))" }}
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Ба рӯйхати сесияҳо
      </button>

      {/* Header */}
      <div className="rounded-2xl p-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{title}</h1>
              <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: sTone.bg, color: sTone.color }}>
                {SESSION_LABELS[exam.session as string] ?? exam.session}
              </Badge>
              <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: stTone.bg, color: stTone.color }}>
                {STATUS_LABELS[exam.status as string] ?? exam.status}
              </Badge>
              {exam.is_published && (
                <Badge className="font-semibold rounded-lg text-[10px] border-0 gap-1" style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>
                  <Eye className="h-3 w-3" />
                  Нашршуда
                </Badge>
              )}
            </div>
            <p className="text-[10.5px] font-semibold tracking-wide mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>
              {(exam.subject as any)?.code ?? "—"}
            </p>
          </div>

          {canManage && (
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl" style={{ background: "hsl(var(--muted)/0.4)", border: "1px solid hsl(var(--border))" }}>
                {exam.is_published ? <Eye className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} /> : <EyeOff className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />}
                <span className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Нашр</span>
                <Switch
                  checked={!!exam.is_published}
                  disabled={togglePublish.isPending}
                  onCheckedChange={(v) => togglePublish.mutate(v)}
                />
              </div>
              {next && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-9 rounded-xl text-[12px] px-3 gap-1.5"
                  disabled={changeStatus.isPending}
                  onClick={() => changeStatus.mutate(next)}
                >
                  {changeStatus.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : next === "archived" ? <Archive className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                  {STATUS_LABELS[next]}
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-5 flex-wrap mt-4 pt-4" style={{ borderTop: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-1.5 text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
            <Calendar className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            {exam.exam_date ? format(new Date(exam.exam_date), "dd.MM.yyyy HH:mm") : "—"}
          </div>
          <div className="flex items-center gap-1.5 text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
            <Clock className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            {exam.duration_minutes} дақ.
          </div>
          <div className="flex items-center gap-1.5 text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
            <Building2 className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            {exam.classroom ? `${(exam.classroom as any).building}-${(exam.classroom as any).number}` : "Толор таъин нашуд"}
          </div>
          <div className="flex items-center gap-1.5 text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
            <UserCog className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            {examinerProfile ? `${(examinerProfile as any).last_name ?? ""} ${(examinerProfile as any).first_name ?? ""}`.trim() : "—"}
          </div>
        </div>
      </div>

      {/* Proctors panel */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-5 py-4 flex items-center justify-between gap-3 flex-wrap" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <Users className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            Ҳайати комиссия ва назоратчиён
          </h3>
          <Button
            size="sm"
            variant="outline"
            className="h-8 rounded-xl text-[11.5px] gap-1.5"
            onClick={() => navigate("/exam-manager/proctors")}
          >
            Идоракунии назоратчиён
            <ExternalLink className="h-3 w-3" />
          </Button>
        </div>
        <div className="p-5 flex flex-wrap gap-2.5">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: "hsl(var(--muted)/0.4)", border: "1px solid hsl(var(--border))" }}>
            <UserCog className="h-3.5 w-3.5" style={{ color: "hsl(263 76% 52%)" }} />
            <span className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Имтиҳонсанҷ:</span>
            <span className="text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
              {examinerProfile ? `${(examinerProfile as any).last_name ?? ""} ${(examinerProfile as any).first_name ?? ""}`.trim() : "—"}
            </span>
          </div>
          {proctorsLoading ? (
            <Skeleton className="h-9 w-40 rounded-xl" />
          ) : (proctors as any[]).length === 0 ? (
            <div className="flex items-center px-3 py-2 rounded-xl" style={{ background: "hsl(var(--muted)/0.4)" }}>
              <span className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Назоратчӣ таъин нашудааст</span>
            </div>
          ) : (
            (proctors as any[]).map((p) => (
              <div key={p.id} className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: "hsl(var(--muted)/0.4)", border: "1px solid hsl(var(--border))" }}>
                <span className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {PROCTOR_ROLE_LABELS[p.role] ?? p.role}:
                </span>
                <span className="text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                  {p.profile ? `${p.profile.last_name ?? ""} ${p.profile.first_name ?? ""}`.trim() : "—"}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Roster + results */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-5 py-4 flex items-center justify-between gap-3 flex-wrap" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <ClipboardList className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            Рӯйхат ва сабти натиҷаҳо
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{roster.length}</span>
          </h3>
          {canManage && exam.status === "completed" && (
            <Button
              size="sm"
              variant="outline"
              className="h-8 rounded-xl text-[11.5px] gap-1.5"
              style={{ color: "hsl(0 72% 44%)", borderColor: "hsl(0 78% 52% / 0.3)" }}
              disabled={lockResults.isPending}
              onClick={handleLock}
            >
              {lockResults.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Lock className="h-3.5 w-3.5" />}
              Қулф кардани натиҷаҳо
            </Button>
          )}
        </div>

        {(studentsLoading || resultsLoading) ? (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="px-5 py-3.5">
                <Skeleton className="h-10 w-full" />
              </div>
            ))}
          </div>
        ) : roster.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <User className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Дар ин гурӯҳ донишҷӯи фаъол ёфт нашуд</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {roster.map((row: any) => {
              const draft = getDraft(row.id);
              const locked = !!row.result?.is_locked;
              const rowSaving = savingId === row.id && saveResult.isPending;
              return (
                <div key={row.id} className="px-5 py-3.5 flex items-center gap-3.5 flex-wrap">
                  <Avatar className="h-9 w-9 flex-shrink-0">
                    {(row.profile as any)?.avatar_url && <AvatarImage src={(row.profile as any).avatar_url} alt="" />}
                    <AvatarFallback className="text-[11px] font-bold" style={{ background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }}>
                      {(row.profile as any)?.first_name || (row.profile as any)?.last_name
                        ? initials((row.profile as any)?.first_name, (row.profile as any)?.last_name)
                        : <User className="h-4 w-4" />}
                    </AvatarFallback>
                  </Avatar>

                  <div className="min-w-[150px]">
                    <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                      {(row.profile as any)?.last_name} {(row.profile as any)?.first_name}
                    </p>
                    <p className="text-[10.5px] font-semibold tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>{row.student_id_number}</p>
                  </div>

                  {row.isNb && (
                    <Badge className="font-semibold rounded-lg text-[10px] border-0 gap-1" style={{ background: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)" }}>
                      <ShieldAlert className="h-3 w-3" />
                      НБ — манъи роҳёбӣ
                    </Badge>
                  )}

                  {locked && (
                    <Badge className="font-semibold rounded-lg text-[10px] border-0 gap-1" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                      <Lock className="h-3 w-3" />
                      Қулфшуда
                    </Badge>
                  )}

                  <div className="flex items-center gap-2 ml-auto flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ғоиб</span>
                      <Switch
                        checked={draft.is_absent}
                        disabled={locked}
                        onCheckedChange={(v) => setDraft(row.id, { is_absent: v, score: v ? "" : draft.score })}
                      />
                    </div>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      placeholder="Бал"
                      value={draft.score}
                      disabled={locked || draft.is_absent}
                      onChange={(e) => setDraft(row.id, { score: e.target.value })}
                      className="h-9 w-20 rounded-xl text-[12.5px] text-center"
                    />
                    <Input
                      placeholder="Қайд"
                      value={draft.notes}
                      disabled={locked}
                      onChange={(e) => setDraft(row.id, { notes: e.target.value })}
                      className="h-9 w-32 rounded-xl text-[12.5px]"
                    />
                    <Button
                      size="sm"
                      className="h-9 rounded-xl text-[11.5px] gap-1.5"
                      disabled={locked || rowSaving}
                      onClick={() => handleSaveRow(row.id, row.isNb)}
                    >
                      {rowSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                      Захира
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Info note */}
      <div className="flex items-start gap-3 p-4 rounded-2xl" style={{ background: "hsl(217 91% 60% / 0.08)", border: "1px solid hsl(217 91% 60% / 0.25)" }}>
        <div className="h-8 w-8 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(217 91% 60% / 0.15)" }}>
          <LockOpen className="h-4 w-4" style={{ color: "hsl(217 80% 48%)" }} />
        </div>
        <div>
          <p className="text-[12.5px] font-bold" style={{ color: "hsl(217 80% 38%)" }}>Дар бораи қулф ва такрории худкор</p>
          <p className="text-[12px] mt-0.5 leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
            Пас аз сабти бали {"<"} 50 (ва на ғоиб), система пас аз 7 рӯз имтиҳони такрориро ба таври худкор месозад.
            Пас аз он ки ҳолати имтиҳон "Тамомшуда" гардад, метавонед натиҷаҳоро қулф кунед — баъд аз он тағйир додан имконнопазир мешавад.
          </p>
        </div>
      </div>
    </div>
  );
}
