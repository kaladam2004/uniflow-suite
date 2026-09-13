import { useMemo } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useConfirm } from "@/components/smart/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Plus, FileText, Sparkles, Clock, Trash2,
  ArrowUpRight, Target, BrainCircuit, PlayCircle, Edit3, ListChecks, History,
} from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

const STATUS_VARIANTS: Record<string, { label: string; color: string; bg: string; border: string }> = {
  draft:      { label: "Сиёҳнавис",     color: "hsl(215 16% 47%)", bg: "hsl(215 16% 47% / 0.12)", border: "hsl(215 16% 47% / 0.3)" },
  generating: { label: "Дар ҳоли тавлид", color: "hsl(38 84% 38%)",  bg: "hsl(38 92% 50% / 0.12)",  border: "hsl(38 92% 50% / 0.3)"  },
  ready:      { label: "Тайёр",          color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)", border: "hsl(160 70% 36% / 0.3)" },
  published:  { label: "Нашршуда",       color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)", border: "hsl(217 91% 60% / 0.3)" },
  archived:   { label: "Бойгонӣ",        color: "hsl(215 16% 47%)", bg: "hsl(215 16% 47% / 0.12)", border: "hsl(215 16% 47% / 0.3)" },
  failed:     { label: "Хатогӣ",         color: "hsl(346 72% 42%)", bg: "hsl(346 78% 52% / 0.12)", border: "hsl(346 78% 52% / 0.3)" },
};

export default function TeacherQuizListPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Shared with /test-center/quizzes (test_center_admin) — keep navigation
  // within whichever prefix this page is currently mounted under. The
  // "new quiz" destination differs: test-center only mounts the builder
  // as /test-center/ai-builder, not a /quizzes/new alias.
  const isTestCenter = location.pathname.startsWith("/test-center");
  const basePath = isTestCenter ? "/test-center" : "/teacher";
  const newQuizPath = isTestCenter ? "/test-center/ai-builder" : "/teacher/quizzes/new";
  const qc = useQueryClient();
  const { confirm, dialog: confirmDialogElement } = useConfirm();

  const { data: quizzes, isLoading } = useQuery({
    queryKey: ["my-quiz-sets-premium", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_sets")
        .select("id, title, status, language, total_questions, time_limit_min, created_at, group_id, subject_id, groups(code,name), subjects(code,name_tg,name_ru)")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      // Hard delete — FK cascade removes quiz_set_questions, quiz_attempts, quiz_attempt_answers.
      // RLS quiz_sets_delete policy permits creator + super_admin/test_center_admin.
      const { error } = await supabase
        .from("quiz_sets")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Тест бо муваффақият ҳазф шуд");
      qc.invalidateQueries({ queryKey: ["my-quiz-sets-premium"] });
    },
    onError: (e: Error) => toast.error(e.message || "Хатогӣ ҳангоми ҳазф"),
  });

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (await confirm({ title: "Шумо мутмаин ҳастед?", description: "Тест ва ҳамаи саволҳои он нест карда мешаванд.", destructive: true })) {
      deleteMut.mutate(id);
    }
  };

  const totals = useMemo(() => {
    const list = quizzes ?? [];
    return {
      total: list.length,
      ready: list.filter((q: any) => q.status === "ready" || q.status === "published").length,
      draft: list.filter((q: any) => q.status === "draft" || q.status === "generating").length,
      questions: list.reduce((a: number, q: any) => a + (q.total_questions ?? 0), 0),
    };
  }, [quizzes]);

  return (
    <div className="space-y-5 w-full">
      {confirmDialogElement}

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Санҷишҳои ман</h1>
            {!isLoading && (
              <span className="text-[13px] tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>{totals.total} тест</span>
            )}
          </div>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            Аз маводҳои таълимии худ (PDF) бо ёрии зеҳни сунъӣ тестҳои худкор омода кунед
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isTestCenter && (
            <Button variant="outline" onClick={() => navigate("/teacher/quizzes/live-history")} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
              <History className="h-3.5 w-3.5" /> Таърихи дарсҳои зинда
            </Button>
          )}
          <Button onClick={() => navigate(newQuizPath)} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
            <Plus className="h-3.5 w-3.5" /> Санҷиши нав
          </Button>
        </div>
      </div>

      {/* Summary */}
      {!isLoading && !!quizzes?.length && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { icon: Target,      label: "Ҷамъ тестҳо",  value: totals.total,     color: "hsl(263 76% 52%)", bg: "hsl(263 80% 60% / 0.12)" },
            { icon: PlayCircle,  label: "Тайёр/нашршуда", value: totals.ready,   color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
            { icon: Sparkles,    label: "Дар кор",       value: totals.draft,    color: "hsl(38 84% 38%)",  bg: "hsl(38 92% 50% / 0.12)"  },
            { icon: ListChecks,  label: "Саволҳо",       value: totals.questions, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
          ].map((s) => (
            <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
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
      )}

      {/* List */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-44 rounded-2xl" />
          ))}
        </div>
      ) : !quizzes?.length ? (
        <div className="py-20 flex flex-col items-center gap-4">
          <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
            <Sparkles className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          </div>
          <div className="text-center">
            <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Ҳанӯз тест нест</p>
            <p className="text-[13px] mt-1 max-w-sm" style={{ color: "hsl(var(--muted-foreground))" }}>
              Шумо метавонед маводи лексияи худро (PDF) бор кунед ва AI ба таври худкор саволҳо месозад
            </p>
          </div>
          <Button size="sm" onClick={() => navigate(newQuizPath)} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
            <Plus className="h-3.5 w-3.5" /> Оғоз кардан
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {quizzes.map((q: any) => {
            const sv = STATUS_VARIANTS[q.status] ?? STATUS_VARIANTS.draft;
            const isActionable = q.status === "ready" || q.status === "published";
            return (
              <Link key={q.id} to={`${basePath}/quizzes/${q.id}`} className="block">
                <div
                  className="group/card relative flex flex-col rounded-2xl overflow-hidden transition-all duration-200 h-full cursor-pointer"
                  style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = sv.border; e.currentTarget.style.boxShadow = `0 8px 24px ${sv.bg}`; e.currentTarget.style.transform = "translateY(-1px)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = "hsl(var(--border))"; e.currentTarget.style.boxShadow = ""; e.currentTarget.style.transform = ""; }}
                >
                  {/* Accent strip */}
                  <div style={{ height: "3px", background: sv.color }} />

                  <div className="flex flex-col gap-3 p-4 flex-1">
                    {/* Top row */}
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-lg" style={{ background: sv.bg, color: sv.color }}>
                        {sv.label}
                      </span>
                      <div className="flex items-center gap-1 opacity-0 group-hover/card:opacity-100 transition-opacity">
                        <Button variant="ghost" size="icon"
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); navigate(`${basePath}/quizzes/${q.id}/edit`); }}
                          className="h-7 w-7 rounded-lg" style={{ color: "hsl(var(--muted-foreground))" }}>
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon"
                          onClick={(e) => handleDelete(q.id, e)}
                          className="h-7 w-7 rounded-lg" style={{ color: "hsl(0 72% 44%)" }}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    <div className="flex-1">
                      <h3 className="text-[14px] font-bold leading-snug line-clamp-2" style={{ color: "hsl(var(--foreground))" }}>
                        {q.title}
                      </h3>

                      <div className="flex items-center gap-1.5 text-[11.5px] font-semibold mt-2.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                        <FileText className="h-3.5 w-3.5" />
                        {q.total_questions} савол
                        <span style={{ color: "hsl(var(--border))" }}>•</span>
                        <Clock className="h-3.5 w-3.5" />
                        {q.time_limit_min} дақ.
                      </div>

                      {(q.subjects?.code || q.groups?.code) && (
                        <div className="flex items-center gap-1.5 flex-wrap mt-2">
                          {q.subjects?.code && (
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-lg"
                              style={{ background: "hsl(var(--muted)/0.6)", color: "hsl(var(--muted-foreground))" }}>
                              {q.subjects.code}
                            </span>
                          )}
                          {q.groups?.code && (
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-lg"
                              style={{ background: "hsl(var(--muted)/0.6)", color: "hsl(var(--muted-foreground))" }}>
                              {q.groups.code}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-3" style={{ borderTop: "1px solid hsl(var(--border))" }}>
                      <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {formatDistanceToNow(new Date(q.created_at), { addSuffix: true })}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11.5px] font-bold" style={{ color: sv.color }}>
                        {isActionable ? (<><PlayCircle className="h-3.5 w-3.5" /> Оғоз кардан</>) : (<><ArrowUpRight className="h-3.5 w-3.5" /> Дидан</>)}
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}

          {/* Add tile */}
          <button type="button" onClick={() => navigate(newQuizPath)}
            className="flex flex-col items-center justify-center gap-3 p-6 rounded-2xl transition-all duration-200"
            style={{ border: "2px dashed hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = "hsl(var(--primary)/0.4)"; e.currentTarget.style.background = "hsl(var(--primary)/0.03)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = "hsl(var(--border))"; e.currentTarget.style.background = ""; }}>
            <div className="h-10 w-10 flex items-center justify-center rounded-2xl" style={{ background: "hsl(var(--muted))" }}>
              <BrainCircuit className="h-5 w-5" />
            </div>
            <p className="text-[13px] font-semibold">Санҷиши нав</p>
          </button>
        </div>
      )}
    </div>
  );
}
