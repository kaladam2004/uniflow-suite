import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, ClipboardEdit, Check, X, Clock, Users2, GraduationCap, Presentation } from "lucide-react";
import i18n from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useOwnFacultyId } from "./useScheduleVersions";

const TYPE_LABEL: Record<string, { tg: string; ru: string }> = {
  time: { tg: "Тағйири вақт", ru: "Изменение времени" },
  room: { tg: "Тағйири аудитория", ru: "Изменение аудитории" },
  teacher: { tg: "Тағйири устод", ru: "Изменение преподавателя" },
  cancel: { tg: "Бекор кардани дарс", ru: "Отмена занятия" },
  other: { tg: "Дигар", ru: "Другое" },
};
const STATUS_STYLE: Record<string, { bg: string; color: string; tg: string; ru: string }> = {
  pending: { bg: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)", tg: "Интизор", ru: "Ожидает" },
  approved: { bg: "hsl(142 71% 45% / 0.12)", color: "hsl(142 71% 30%)", tg: "Тасдиқшуда", ru: "Одобрено" },
  rejected: { bg: "hsl(0 84% 52% / 0.1)", color: "hsl(0 84% 42%)", tg: "Радшуда", ru: "Отклонено" },
};

interface RequestRow {
  id: string;
  request_type: string;
  reason: string;
  status: string;
  created_at: string;
  requested_weekday: string | null;
  requested_time_slot_id: string | null;
  requested_classroom_id: string | null;
  review_note: string | null;
  schedule_lesson_id: string;
}

export default function AIScheduleChangeRequestsPage() {
  const isRu = i18n.language === "ru";
  const qc = useQueryClient();
  const facultyId = useOwnFacultyId();
  const [tab, setTab] = useState<"pending" | "approved" | "rejected">("pending");

  const { data, isLoading, error } = useQuery({
    queryKey: ["ai-schedule-change-requests", facultyId],
    queryFn: async () => {
      const { data: requests, error: reqErr } = await supabase
        .from("schedule_change_requests")
        .select("id, request_type, reason, status, created_at, requested_weekday, requested_time_slot_id, requested_classroom_id, review_note, schedule_lesson_id")
        .order("created_at", { ascending: false });
      if (reqErr) throw reqErr;
      const rows = (requests ?? []) as RequestRow[];
      const lessonIds = [...new Set(rows.map((r) => r.schedule_lesson_id))];
      if (lessonIds.length === 0) return { rows, lessonById: new Map(), teacherById: new Map(), roomById: new Map() };

      const { data: lessons } = await supabase
        .from("schedule_lessons")
        .select("id, weekday, time_slot_id, subject_id, teacher_id, classroom_id, group_id")
        .in("id", lessonIds);

      const subjectIds = [...new Set((lessons ?? []).map((l) => l.subject_id))];
      const teacherIds = [...new Set((lessons ?? []).map((l) => l.teacher_id))];
      const groupIds = [...new Set((lessons ?? []).map((l) => l.group_id))];

      const [{ data: subjects }, { data: profiles }, { data: groups }] = await Promise.all([
        subjectIds.length ? supabase.from("subjects").select("id, name_tg").in("id", subjectIds) : Promise.resolve({ data: [] as any[] }),
        teacherIds.length ? supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", teacherIds) : Promise.resolve({ data: [] as any[] }),
        groupIds.length ? supabase.from("groups").select("id, name").in("id", groupIds) : Promise.resolve({ data: [] as any[] }),
      ]);

      const subjectById = new Map((subjects ?? []).map((s: any) => [s.id, s.name_tg]));
      const teacherById = new Map((profiles ?? []).map((p: any) => [p.user_id, [p.last_name, p.first_name].filter(Boolean).join(" ")]));
      const groupById = new Map((groups ?? []).map((g: any) => [g.id, g.name]));
      const lessonById = new Map((lessons ?? []).map((l: any) => [l.id, {
        ...l, subjectName: subjectById.get(l.subject_id), teacherName: teacherById.get(l.teacher_id), groupName: groupById.get(l.group_id),
      }]));

      return { rows, lessonById, teacherById };
    },
  });

  const rows = data?.rows ?? [];
  const visible = useMemo(() => rows.filter((r) => r.status === tab), [rows, tab]);
  const counts = useMemo(() => ({
    pending: rows.filter((r) => r.status === "pending").length,
    approved: rows.filter((r) => r.status === "approved").length,
    rejected: rows.filter((r) => r.status === "rejected").length,
  }), [rows]);

  const review = useMutation({
    mutationFn: async ({ id, decision }: { id: string; decision: "approved" | "rejected" }) => {
      const { error: e } = await supabase.rpc("review_schedule_change_request", { p_request_id: id, p_decision: decision, p_note: null });
      if (e) throw e;
    },
    onSuccess: (_v, { decision }) => {
      toast.success(decision === "approved" ? (isRu ? "Одобрено" : "Тасдиқ шуд") : (isRu ? "Отклонено" : "Рад шуд"));
      qc.invalidateQueries({ queryKey: ["ai-schedule-change-requests"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!facultyId) {
    return <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}><p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Факультет не определён" : "Факултет муайян нашудааст"}</p></div>;
  }

  return (
    <div className="space-y-5 pb-10">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{isRu ? "Запросы на изменение" : "Талаботи ислоҳот"}</h1>
        <p className="mt-1 text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
          {isRu ? "Запросы преподавателей и кафедр на изменение времени, аудитории или занятия." : "Дархостҳои омӯзгорон ва кафедраҳо барои тағйир додани вақт, аудитория ё дарс."}
        </p>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
        <TabsList className="h-9 rounded-xl">
          <TabsTrigger value="pending" className="text-xs rounded-lg">{isRu ? "Ожидают" : "Интизор"} ({counts.pending})</TabsTrigger>
          <TabsTrigger value="approved" className="text-xs rounded-lg">{isRu ? "Одобрены" : "Тасдиқшуда"} ({counts.approved})</TabsTrigger>
          <TabsTrigger value="rejected" className="text-xs rounded-lg">{isRu ? "Отклонены" : "Радшуда"} ({counts.rejected})</TabsTrigger>
        </TabsList>
      </Tabs>

      {error ? (
        <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{(error as Error).message}</p>
        </div>
      ) : isLoading ? (
        <div className="flex h-40 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} /></div>
      ) : visible.length === 0 ? (
        <div className="flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-2xl p-10 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <ClipboardEdit className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Здесь пока пусто" : "Ин ҷо ҳоло холист"}</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visible.map((r) => {
            const lesson = data?.lessonById.get(r.schedule_lesson_id) as any;
            const st = STATUS_STYLE[r.status];
            const tl = TYPE_LABEL[r.request_type];
            return (
              <div key={r.id} className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="mb-1 flex items-center gap-2">
                      <span className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide" style={{ background: st.bg, color: st.color }}>{isRu ? st.ru : st.tg}</span>
                      <span className="text-[11px] font-semibold" style={{ color: "hsl(217 80% 48%)" }}>{isRu ? tl?.ru : tl?.tg}</span>
                    </div>
                    <p className="text-[13.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{lesson?.subjectName ?? "—"}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <span className="flex items-center gap-1"><Users2 className="h-3 w-3" />{lesson?.groupName ?? "—"}</span>
                      <span className="flex items-center gap-1"><GraduationCap className="h-3 w-3" />{lesson?.teacherName ?? "—"}</span>
                      <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{new Date(r.created_at).toLocaleDateString(isRu ? "ru-RU" : "tg-TJ")}</span>
                    </div>
                    <p className="mt-2 text-[12px]" style={{ color: "hsl(var(--foreground))" }}>{r.reason}</p>
                    {r.review_note && <p className="mt-1 text-[11px] italic" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Комментарий" : "Изоҳ"}: {r.review_note}</p>}
                  </div>
                  {r.status === "pending" && (
                    <div className="flex flex-shrink-0 gap-1.5">
                      <Button size="sm" variant="outline" className="gap-1 rounded-xl text-[11.5px]" style={{ color: "hsl(0 84% 42%)" }} onClick={() => review.mutate({ id: r.id, decision: "rejected" })} disabled={review.isPending}>
                        <X className="h-3.5 w-3.5" /> {isRu ? "Отклонить" : "Рад"}
                      </Button>
                      <Button size="sm" className="gap-1 rounded-xl text-[11.5px]" onClick={() => review.mutate({ id: r.id, decision: "approved" })} disabled={review.isPending}>
                        <Check className="h-3.5 w-3.5" /> {isRu ? "Одобрить" : "Тасдиқ"}
                      </Button>
                    </div>
                  )}
                </div>
                {r.status === "approved" && (
                  <p className="mt-2 flex items-center gap-1.5 text-[11px]" style={{ color: "hsl(38 84% 38%)" }}>
                    <Presentation className="h-3 w-3" />
                    {isRu ? "Одобрение — решение. Примените изменение вручную на странице расписания." : "Тасдиқ як қарор аст — тағйиротро худатон дар саҳифаи Ҷадвали дарсӣ татбиқ кунед."}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
