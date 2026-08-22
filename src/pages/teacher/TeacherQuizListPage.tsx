import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useConfirm } from "@/components/smart/ConfirmDialog";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Plus, FileText, Sparkles, Clock, Loader2, Trash2, 
  ArrowUpRight, Target, BrainCircuit, PlayCircle, Edit3
} from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

const STATUS_VARIANTS: Record<string, { label: string; color: string }> = {
  draft: { label: "Сиёҳнавис", color: "slate" },
  generating: { label: "Дар ҳоли тавлид", color: "amber" },
  ready: { label: "Тайёр", color: "emerald" },
  published: { label: "Нашршуда", color: "blue" },
  archived: { label: "Бойгонӣ", color: "slate" },
  failed: { label: "Хатогӣ", color: "rose" },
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

  return (
    <div className="premium-page animate-in fade-in duration-500">
      {confirmDialogElement}
      <div className="max-w-[1440px] mx-auto space-y-10 px-6 pb-20">

        {/* ── Light Clean Header ─────────────────────────────────────── */}
        <div className="relative overflow-hidden rounded-[2.5rem] bg-white border border-slate-200 p-8 md:p-10 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-8">
          <div className="absolute top-0 right-0 w-64 h-64 bg-violet-50 rounded-full blur-3xl pointer-events-none transform translate-x-1/2 -translate-y-1/2" />
          
          <div className="relative z-10 space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-50 border border-violet-100">
              <BrainCircuit className="h-4 w-4 text-violet-600" />
              <span className="text-xs font-bold text-violet-700 uppercase tracking-widest">AI Assessment Studio</span>
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight">
              Тестҳои Интерактивӣ
            </h1>
            <p className="text-slate-500 text-sm max-w-lg leading-relaxed">
              Аз маводҳои таълимии худ (PDF) бо ёрии зеҳни сунъӣ тестҳои худкор омода кунед.
            </p>
          </div>

          <div className="relative z-10">
            <Button onClick={() => navigate(newQuizPath)} className="h-12 px-6 rounded-xl font-bold gap-2 bg-violet-600 hover:bg-violet-700 text-white shadow-md shadow-violet-500/20">
              <Plus className="h-5 w-5" />
              ТЕСТИ НАВ СОЗЕД
            </Button>
          </div>
        </div>

        {/* ── Content ─────────────────────────────────────── */}
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-800 tracking-tight flex items-center gap-2">
              <Target className="h-5 w-5 text-violet-500" />
              Базаи тестҳои ман
            </h2>
            <Badge variant="secondary" className="rounded-lg font-bold text-xs px-3 py-1 bg-slate-100 text-slate-500">
              {quizzes?.length || 0} ТЕСТ
            </Badge>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-48 rounded-[2rem]" />
              ))}
            </div>
          ) : !quizzes?.length ? (
            <div className="flex flex-col items-center justify-center py-24 text-center border border-dashed border-slate-200 bg-white rounded-[2rem]">
              <div className="w-16 h-16 rounded-full bg-violet-50 flex items-center justify-center mb-6">
                <Sparkles className="h-8 w-8 text-violet-500" />
              </div>
              <h3 className="text-xl font-bold text-slate-800 mb-2">Ҳанӯз тест нест</h3>
              <p className="text-sm text-slate-500 max-w-sm mb-6 leading-relaxed">
                Шумо метавонед маводи лексияи худро (PDF) бор кунед ва AI ба таври худкор саволҳо месозад.
              </p>
              <Button onClick={() => navigate(newQuizPath)} className="h-10 px-6 rounded-xl font-semibold gap-2 bg-slate-900 text-white">
                <Plus className="h-4 w-4" />
                Оғоз кардан
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {quizzes.map((q: any, i: number) => {
                const sv = STATUS_VARIANTS[q.status] ?? STATUS_VARIANTS.draft;
                return (
                  <motion.div key={q.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                    <Link to={`${basePath}/quizzes/${q.id}`}>
                      <PremiumCard className="p-6 h-full flex flex-col group cursor-pointer border border-slate-100 hover:border-violet-200 transition-all duration-300 relative overflow-hidden">
                        
                        {/* Decorative background element */}
                        <div className={cn(
                          "absolute -top-10 -right-10 w-32 h-32 rounded-full opacity-[0.03] group-hover:opacity-[0.08] transition-opacity duration-500",
                          sv.color === "emerald" ? "bg-emerald-600" :
                          sv.color === "amber" ? "bg-amber-600" :
                          sv.color === "blue" ? "bg-blue-600" :
                          sv.color === "rose" ? "bg-rose-600" :
                          "bg-slate-600"
                        )} />

                        <div className="flex items-start justify-between mb-4 relative z-10">
                          <Badge className={cn(
                            "font-bold text-xs border-none px-2.5 py-0.5",
                            sv.color === "emerald" ? "bg-emerald-50 text-emerald-600" :
                            sv.color === "amber" ? "bg-amber-50 text-amber-600" :
                            sv.color === "blue" ? "bg-blue-50 text-blue-600" :
                            sv.color === "rose" ? "bg-rose-50 text-rose-600" :
                            "bg-slate-100 text-slate-600"
                          )}>
                            {sv.label}
                          </Badge>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button variant="ghost" size="icon" onClick={(e) => { e.preventDefault(); navigate(`${basePath}/quizzes/${q.id}/edit`); }} className="h-8 w-8 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 z-20">
                              <Edit3 className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={(e) => handleDelete(q.id, e)} className="h-8 w-8 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 z-20">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>

                        <div className="flex-1 relative z-10">
                          <h3 className="text-lg font-bold text-slate-800 leading-snug mb-3 group-hover:text-violet-600 transition-colors line-clamp-2">
                            {q.title}
                          </h3>
                          
                          <div className="space-y-2.5">
                            <div className="flex items-center text-xs font-bold text-slate-500 gap-2">
                              <FileText className="h-3.5 w-3.5 text-slate-400" />
                              {q.total_questions} савол
                              <span className="text-slate-300 mx-1">•</span>
                              <Clock className="h-3.5 w-3.5 text-slate-400" />
                              {q.time_limit_min} дақ.
                            </div>
                            {(q.subjects?.code || q.groups?.code) && (
                              <div className="flex items-center gap-2">
                                {q.subjects?.code && <Badge variant="secondary" className="bg-slate-100 text-slate-600 border-none font-bold text-[9px] uppercase">{q.subjects.code}</Badge>}
                                {q.groups?.code && <Badge variant="secondary" className="bg-slate-100 text-slate-600 border-none font-bold text-[9px] uppercase">{q.groups.code}</Badge>}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between relative z-10">
                          <span className="text-xs text-slate-500 font-medium">
                            {formatDistanceToNow(new Date(q.created_at), { addSuffix: true })}
                          </span>
                          <div className="flex items-center gap-1.5 text-xs font-bold text-violet-600 group-hover:translate-x-1 transition-transform">
                            {sv.label === "Тайёр" || sv.label === "Нашршуда" ? (
                              <><PlayCircle className="h-4 w-4" /> Оғоз кардан</>
                            ) : (
                              <><ArrowUpRight className="h-4 w-4" /> Дидан</>
                            )}
                          </div>
                        </div>

                      </PremiumCard>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
