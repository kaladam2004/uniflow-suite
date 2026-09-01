import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  UploadCloud, Loader2, Sparkles, FileText, BrainCircuit,
  AlertCircle, Pencil, ChevronRight, ChevronLeft, Check,
  BookOpen, Users, Globe, Gauge, Hash, Clock, Target,
  Shuffle, Eye, RefreshCcw, Zap, X, CheckCircle2,
  XCircle, ArrowRight
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

/* ─── Types ──────────────────────────────────────────────────── */
type QType   = "mcq" | "true_false" | "short_answer" | "drag_drop";
type Step    = 1 | 2 | 3;
type GenPhase = "uploading" | "analyzing" | "generating" | "done" | "error";

/* ─── Static config ──────────────────────────────────────────── */
const STEPS = [
  { num: 1 as Step, label: "Асосӣ",    desc: "Унвон ва фан" },
  { num: 2 as Step, label: "Танзимот", desc: "Навъ ва вақт"  },
  { num: 3 as Step, label: "PDF & AI", desc: "Бор кардан"    },
];

const QTYPE_META = [
  { id: "mcq" as QType,          label: "MCQ",             desc: "4 вариантӣ"  },
  { id: "true_false" as QType,   label: "Дуруст/Нодуруст", desc: "2 вариантӣ"  },
  { id: "short_answer" as QType, label: "Ҷавоби кӯтоҳ",    desc: "Матни озод"  },
  { id: "drag_drop" as QType,    label: "Drag & Drop",     desc: "Мутобиқкунӣ" },
];

const DIFFICULTY_META = [
  { id: "easy",   label: "Осон",   color: "emerald", width: "25%"  },
  { id: "medium", label: "Миёна",  color: "amber",   width: "50%"  },
  { id: "hard",   label: "Душвор", color: "rose",    width: "75%"  },
  { id: "mixed",  label: "Омехта", color: "violet",  width: "100%" },
] as const;

const LANG_META = [
  { id: "tg" as const, label: "Тоҷикӣ",  flag: "🇹🇯" },
  { id: "ru" as const, label: "Русӣ",    flag: "🇷🇺" },
  { id: "en" as const, label: "English", flag: "🇬🇧" },
];

const GEN_PHASES: { key: GenPhase; label: string; sub: string }[] = [
  { key: "uploading",  label: "PDF бор карда мешавад",       sub: "Файл захира мешавад..."            },
  { key: "analyzing",  label: "AI матнро таҳлил мекунад",    sub: "Мазмун хонда мешавад..."           },
  { key: "generating", label: "Саволҳо тавлид мешаванд",     sub: "AI саволҳо месозад..."             },
  { key: "done",       label: "Омода!",                       sub: "Саволҳо бомуваффақият тавлид шуд"  },
  { key: "error",      label: "Хатогӣ",                       sub: ""                                 },
];

/* ─── Presentational token palette (visual only — mirrors DIFFICULTY_META.color) ── */
const TONE: Record<string, { color: string; bg: string; border: string }> = {
  violet:  { color: "hsl(263 76% 52%)", bg: "hsl(263 80% 60% / 0.12)", border: "hsl(263 76% 52% / 0.3)" },
  emerald: { color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)", border: "hsl(160 70% 36% / 0.3)" },
  amber:   { color: "hsl(38 84% 38%)",  bg: "hsl(38 92% 50% / 0.12)",  border: "hsl(38 92% 50% / 0.3)"  },
  rose:    { color: "hsl(346 72% 42%)", bg: "hsl(346 78% 52% / 0.12)", border: "hsl(346 78% 52% / 0.3)" },
};

/* ─── Component ──────────────────────────────────────────────── */
export default function TeacherQuizBuilderPage() {
  const { user }  = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();
  // Shared with /test-center/ai-builder and /test-center/quizzes/:id/edit
  // (test_center_admin) — keep post-save navigation within the current prefix.
  const isTestCenter = location.pathname.startsWith("/test-center");
  const basePath  = isTestCenter ? "/test-center" : "/teacher";
  const { id: editId } = useParams<{ id?: string }>();
  const isEdit    = !!editId;
  const fileRef   = useRef<HTMLInputElement>(null);

  /* ── Form state ── */
  const [step,    setStep]    = useState<Step>(1);
  const [loaded,  setLoaded]  = useState(!isEdit);   // skip loading if create
  const [title,   setTitle]   = useState("");
  const [desc,    setDesc]    = useState("");
  const [lang,    setLang]    = useState<"tg"|"ru"|"en">("tg");
  const [diff,    setDiff]    = useState<"easy"|"medium"|"hard"|"mixed">("medium");
  const [totalQ,  setTotalQ]  = useState(50);
  const [timeLim, setTimeLim] = useState(60);
  const [passing, setPassing] = useState(50);
  const [subjId,  setSubjId]  = useState<string | null>(null);
  const [grpId,   setGrpId]   = useState<string | null>(null);
  const [qTypes,  setQTypes]  = useState<QType[]>(["mcq"]);
  const [shuffQ,  setShuffQ]  = useState(true);
  const [shuffO,  setShuffO]  = useState(true);
  const [showRes, setShowRes] = useState(true);
  const [maxAtt,  setMaxAtt]  = useState(1);

  /* ── PDF / generation state ── */
  const [pdfFile,  setPdfFile]  = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [busy,     setBusy]     = useState(false);
  const [genPhase, setGenPhase] = useState<GenPhase | null>(null);
  const [genId,    setGenId]    = useState<string | null>(null);
  const [genCount, setGenCount] = useState(0);
  const [genError, setGenError] = useState<string | null>(null);

  /* ── Load edit data ── */
  useEffect(() => {
    if (!isEdit || !editId) return;
    supabase
      .from("quiz_sets")
      .select("*")
      .eq("id", editId)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setTitle(data.title ?? "");
          setDesc(data.description ?? "");
          setLang((data.language as any) ?? "tg");
          setDiff((data.difficulty as any) ?? "medium");
          setTotalQ(data.total_questions ?? 50);
          setTimeLim(data.time_limit_min ?? 60);
          setPassing(data.passing_score ?? 50);
          setSubjId(data.subject_id ?? null);
          setGrpId(data.group_id ?? null);
          setQTypes((data.question_types as QType[]) ?? ["mcq"]);
          setShuffQ(data.shuffle_questions ?? true);
          setShuffO(data.shuffle_options ?? true);
          setShowRes(data.show_results_immediately ?? true);
          setMaxAtt(data.max_attempts ?? 1);
        }
        setLoaded(true);
      });
  }, [editId, isEdit]);

  /* ── Supabase queries ──
     test_center_admin has no teacher_loads rows of their own, so at
     /test-center/ai-builder these pickers must source the full subject/group
     lists directly instead of scoping to the current user's load. */
  const { data: subjects = [] } = useQuery({
    queryKey: ["teacher-subjects", user?.id, isTestCenter],
    enabled: !!user,
    queryFn: async () => {
      if (isTestCenter) {
        const { data } = await supabase
          .from("subjects")
          .select("id, code, name_tg, name_ru")
          .is("deleted_at", null)
          .order("name_tg");
        return data ?? [];
      }
      const { data } = await supabase
        .from("teacher_loads")
        .select("subject_id, subjects(id, code, name_tg, name_ru)")
        .eq("teacher_id", user!.id);
      const seen = new Set<string>();
      return (data ?? [])
        .map((r: any) => r.subjects)
        .filter((s: any) => s && !seen.has(s.id) && seen.add(s.id));
    },
  });

  const { data: groups = [] } = useQuery({
    queryKey: ["teacher-groups", user?.id, isTestCenter],
    enabled: !!user,
    queryFn: async () => {
      if (isTestCenter) {
        const { data } = await supabase
          .from("groups")
          .select("id, code, name")
          .is("deleted_at", null)
          .eq("is_active", true)
          .order("name");
        return data ?? [];
      }
      const { data } = await supabase
        .from("teacher_loads")
        .select("group_id, groups(id, code, name)")
        .eq("teacher_id", user!.id);
      const seen = new Set<string>();
      return (data ?? [])
        .map((r: any) => r.groups)
        .filter((g: any) => g && !seen.has(g.id) && seen.add(g.id));
    },
  });

  /* ── Helpers ── */
  const toggleQType = (t: QType) =>
    setQTypes((p) => p.includes(t) ? p.filter((x) => x !== t) : [...p, t]);

  const handleFilePick = (file: File) => {
    if (file.type !== "application/pdf") { toast.error("Танҳо PDF файл иҷозат дорад"); return; }
    if (file.size > 30 * 1024 * 1024)   { toast.error("Ҳаҷми файл аз 30 MB зиёд нест"); return; }
    setPdfFile(file);
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFilePick(file);
  }, []); // eslint-disable-line

  /* ── Validation ── */
  const step1OK = title.trim().length >= 2;
  const step2OK = qTypes.length > 0;
  const step3OK = isEdit || !!pdfFile;

  /* ── Submit ── */
  const handleSubmit = async () => {
    if (!user) return;

    /* Edit mode — just update */
    if (isEdit && editId) {
      setBusy(true);
      try {
        const { error } = await supabase.from("quiz_sets").update({
          title, description: desc || null, subject_id: subjId, group_id: grpId,
          language: lang, difficulty: diff, total_questions: totalQ,
          time_limit_min: timeLim, passing_score: passing, question_types: qTypes,
          shuffle_questions: shuffQ, shuffle_options: shuffO,
          show_results_immediately: showRes, max_attempts: maxAtt,
        }).eq("id", editId);
        if (error) throw error;
        toast.success("Тест бомуваффақият навсозӣ шуд");
        navigate(`${basePath}/quizzes/${editId}`);
      } catch (e: any) {
        toast.error(e.message ?? "Хатолик");
      } finally {
        setBusy(false);
      }
      return;
    }

    /* Create mode */
    if (!pdfFile) return toast.error("Лутфан PDF файл интихоб кунед");

    setBusy(true);
    setGenPhase("uploading");

    try {
      /* 1. Insert quiz_set */
      const { data: created, error: createErr } = await supabase
        .from("quiz_sets")
        .insert({
          title, description: desc || null, subject_id: subjId, group_id: grpId,
          language: lang, difficulty: diff, status: "draft",
          total_questions: totalQ, time_limit_min: timeLim,
          passing_score: passing, question_types: qTypes,
          shuffle_questions: shuffQ, shuffle_options: shuffO,
          show_results_immediately: showRes, max_attempts: maxAtt,
          created_by: user.id,
        })
        .select()
        .single();
      if (createErr) throw createErr;

      setGenId(created.id);

      /* 2. Upload PDF */
      const safeName = pdfFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${user.id}/${created.id}/${Date.now()}-${safeName}`;
      const { error: upErr } = await supabase.storage
        .from("quiz-pdfs")
        .upload(path, pdfFile, { contentType: "application/pdf" });
      if (upErr) throw upErr;

      await supabase.from("quiz_sets")
        .update({ pdf_path: path, pdf_filename: pdfFile.name })
        .eq("id", created.id);

      /* 3. Invoke AI edge function — await the result directly */
      setGenPhase("analyzing");

      // Advance display to "generating" while waiting (phase timer)
      const phaseTimer = setTimeout(() => setGenPhase("generating"), 4000);

      const { data: fnResult, error: fnErr } = await supabase.functions.invoke(
        "ai-quiz-generate",
        { body: { quiz_set_id: created.id } }
      );

      clearTimeout(phaseTimer);

      if (fnErr) {
        // Network / invocation-level error — mark DB as failed ourselves
        await supabase.from("quiz_sets")
          .update({ status: "failed" })
          .eq("id", created.id);
        throw new Error(fnErr.message ?? "Edge function уланишда хатолик");
      }

      const result = fnResult as { ok?: boolean; generated?: number; error?: string } | null;
      if (result?.error) {
        // Edge function already called markFailed() in DB; surface the message
        throw new Error(result.error);
      }

      // Ensure "generating" step is visible briefly before jumping to done
      setGenPhase("generating");
      await new Promise<void>((r) => setTimeout(r, 700));

      setGenCount(result?.generated ?? totalQ);
      setGenPhase("done");
      setBusy(false);

    } catch (e: any) {
      console.error("Quiz generation error:", e);
      setGenPhase("error");
      setGenError(e.message ?? "Номаълум хатогӣ рӯй дод");
      setBusy(false);
    }
  };

  /* ─────────────────────────────────────────────────────────────
     LOADING
  ──────────────────────────────────────────────────────────────*/
  if (!loaded) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <Loader2 className="h-8 w-8 animate-spin" style={{ color: "hsl(263 76% 52%)" }} />
        <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот бор карда мешавад...</p>
      </div>
    );
  }

  /* ─────────────────────────────────────────────────────────────
     AI GENERATION SCREEN
  ──────────────────────────────────────────────────────────────*/
  if (genPhase) {
    const orderedPhases = ["uploading", "analyzing", "generating", "done"] as const;
    const curIdx = orderedPhases.indexOf(genPhase as any);
    const isDone  = genPhase === "done";
    const isError = genPhase === "error";
    const phaseInfo = GEN_PHASES.find(p => p.key === genPhase)!;
    const iconTone = isDone ? TONE.emerald : isError ? TONE.rose : TONE.violet;

    return (
      <div className="flex items-center justify-center min-h-[calc(100vh-140px)] px-4">
        <div className="w-full max-w-md">
          <div className="rounded-2xl p-10 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>

            {/* Animated icon */}
            <div
              className="w-20 h-20 rounded-full mx-auto mb-8 flex items-center justify-center"
              style={{ background: iconTone.bg }}
            >
              {isDone  ? <CheckCircle2 className="h-10 w-10" style={{ color: iconTone.color }} /> :
               isError ? <XCircle      className="h-10 w-10" style={{ color: iconTone.color }} /> : (
                <div className="animate-spin">
                  <BrainCircuit className="h-10 w-10" style={{ color: iconTone.color }} />
                </div>
              )}
            </div>

            <h2 className="text-[19px] font-bold mb-2" style={{ color: isDone || isError ? iconTone.color : "hsl(var(--foreground))" }}>
              {phaseInfo.label}
            </h2>
            <p className="text-[13px] mb-8 min-h-[1.25rem]" style={{ color: "hsl(var(--muted-foreground))" }}>
              {isError ? "" : phaseInfo.sub}
            </p>

            {/* Error detail */}
            {isError && genError && (
              <div className="text-left rounded-xl p-4 mb-6" style={{ background: TONE.rose.bg, border: `1px solid ${TONE.rose.border}` }}>
                <p className="text-[10.5px] font-bold uppercase tracking-wider mb-1" style={{ color: TONE.rose.color }}>Хатогӣ</p>
                <p className="text-[13px] leading-relaxed" style={{ color: TONE.rose.color }}>{genError}</p>
              </div>
            )}

            {/* Phase steps */}
            {!isError && (
              <div className="space-y-2.5 mb-8 text-left">
                {orderedPhases.map((phase, i) => {
                  const isComplete = isDone || i < curIdx;
                  const isCurrent  = !isDone && i === curIdx;
                  const label      = GEN_PHASES.find(p => p.key === phase)?.label ?? "";
                  const rowTone    = isComplete ? TONE.emerald : TONE.violet;

                  return (
                    <div
                      key={phase}
                      className="flex items-center gap-3 px-4 py-3 rounded-xl border transition-all duration-500"
                      style={
                        isComplete ? { background: TONE.emerald.bg, borderColor: TONE.emerald.border } :
                        isCurrent  ? { background: TONE.violet.bg, borderColor: TONE.violet.border } :
                        { background: "hsl(var(--muted)/0.5)", borderColor: "transparent", opacity: 0.5 }
                      }
                    >
                      <div
                        className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                        style={{ background: isComplete || isCurrent ? rowTone.color : "hsl(var(--muted-foreground)/0.3)" }}
                      >
                        {isComplete ? (
                          <Check className="h-3.5 w-3.5 text-white" />
                        ) : isCurrent ? (
                          <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <span className="text-[10px] font-bold text-white">{i + 1}</span>
                        )}
                      </div>
                      <span
                        className="text-[13px] font-semibold"
                        style={{ color: isComplete ? TONE.emerald.color : isCurrent ? TONE.violet.color : "hsl(var(--muted-foreground))" }}
                      >
                        {label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Progress bar */}
            {!isDone && !isError && (
              <div className="h-1.5 rounded-full overflow-hidden mb-6" style={{ background: "hsl(var(--muted))" }}>
                <div
                  className="h-full rounded-full transition-all duration-1000"
                  style={{ width: curIdx === 0 ? "15%" : curIdx === 1 ? "50%" : "80%", background: TONE.violet.color }}
                />
              </div>
            )}

            {/* Done CTA */}
            {isDone && (
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-2" style={{ background: TONE.emerald.bg, border: `1px solid ${TONE.emerald.border}` }}>
                  <Zap className="h-4 w-4" style={{ color: TONE.emerald.color }} />
                  <span className="text-[13px] font-bold" style={{ color: TONE.emerald.color }}>{genCount} савол тавлид шуд!</span>
                </div>
                <Button
                  onClick={() => navigate(`${basePath}/quizzes/${genId}`)}
                  className="w-full h-12 rounded-xl font-semibold gap-2 text-white text-[14px] hover:opacity-90 transition-opacity"
                  style={{ background: TONE.emerald.color }}
                >
                  <ArrowRight className="h-4.5 w-4.5" /> Тестро дидан
                </Button>
              </div>
            )}

            {/* Error CTA */}
            {isError && (
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={() => { setGenPhase(null); setBusy(false); setGenError(null); }}
                  className="flex-1 h-11 rounded-xl font-semibold text-[13px]"
                >
                  <ChevronLeft className="h-4 w-4 mr-1" /> Бозгашт
                </Button>
                {genId && (
                  <Button
                    onClick={() => navigate(`${basePath}/quizzes/${genId}`)}
                    className="flex-1 h-11 rounded-xl font-semibold text-[13px]"
                  >
                    Тестро дидан
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ─────────────────────────────────────────────────────────────
     MAIN FORM
  ──────────────────────────────────────────────────────────────*/
  return (
    <div className="space-y-5 w-full max-w-3xl mx-auto pb-10">

      {/* ── Page title ── */}
      <div className="flex items-center gap-3">
        <div
          className="w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0"
          style={{ background: TONE.violet.bg }}
        >
          {isEdit ? <Pencil className="h-5 w-5" style={{ color: TONE.violet.color }} /> : <BrainCircuit className="h-5 w-5" style={{ color: TONE.violet.color }} />}
        </div>
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
            {isEdit ? "Таҳрири тест" : "Тавлиди тест бо AI"}
          </h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            {isEdit
              ? "Танзимотро навсозӣ кунед ва захира кунед"
              : "PDF бор кунед — AI дар 3 қадам саволҳоро худкор месозад"}
          </p>
        </div>
      </div>

      {/* ── Step indicator (create only) ── */}
      {!isEdit && (
        <div className="flex items-center">
          {STEPS.map((s, i) => (
            <div key={s.num} className="flex items-center flex-1 last:flex-none">
              <button
                disabled={step <= s.num}
                onClick={() => step > s.num && setStep(s.num)}
                className={cn(
                  "flex items-center gap-2 rounded-xl px-3 py-2 transition-all select-none",
                  step < s.num ? "cursor-default" : step > s.num ? "cursor-pointer hover:bg-[hsl(var(--accent))]" : ""
                )}
                style={{ background: step === s.num ? TONE.violet.bg : "transparent", opacity: step < s.num ? 0.4 : 1 }}
              >
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold flex-shrink-0"
                  style={{
                    background: step > s.num ? TONE.emerald.color : step === s.num ? TONE.violet.color : "hsl(var(--muted))",
                    color: step >= s.num ? "#fff" : "hsl(var(--muted-foreground))",
                  }}
                >
                  {step > s.num ? <Check className="h-3.5 w-3.5" /> : s.num}
                </div>
                <div className="hidden sm:block">
                  <p className="text-[13px] font-bold leading-tight" style={{ color: step === s.num ? TONE.violet.color : "hsl(var(--muted-foreground))" }}>
                    {s.label}
                  </p>
                  <p className="text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.desc}</p>
                </div>
              </button>
              {i < STEPS.length - 1 && (
                <div
                  className="h-px flex-1 mx-1 transition-colors duration-500"
                  style={{ background: step > s.num ? TONE.emerald.color : "hsl(var(--border))" }}
                />
              )}
            </div>
          ))}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          STEP 1  —  Basic Info   (also shown in edit mode)
      ════════════════════════════════════════════════════════════*/}
      {(step === 1 || isEdit) && (
        <div className="rounded-2xl p-6 md:p-8 space-y-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-3 pb-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: TONE.violet.bg }}>
              <BookOpen className="h-4 w-4" style={{ color: TONE.violet.color }} />
            </div>
            <h3 className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Маълумоти асосӣ</h3>
          </div>

          {/* Title */}
          <div>
            <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
              Номи тест <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
            </Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Масалан: Физика — Кинематика (боби 3) аз рӯи тест"
              maxLength={200}
              className="mt-1.5 h-11 rounded-xl text-[13px]"
            />
            <p className="text-[11px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{title.length}/200</p>
          </div>

          {/* Description */}
          <div>
            <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Тавсиф</Label>
            <Textarea
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="Мақсади тест ё маълумоти иловагӣ..."
              className="mt-1.5 rounded-xl text-[13px] resize-none"
            />
          </div>

          {/* Subject + Group */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label className="text-[11.5px] font-semibold flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                <BookOpen className="h-3.5 w-3.5" /> Фан
              </Label>
              <Select value={subjId ?? "none"} onValueChange={(v) => setSubjId(v === "none" ? null : v)}>
                <SelectTrigger className="mt-1.5 h-11 rounded-xl text-[13px]">
                  <SelectValue placeholder="Танланг…" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— Барчаси —</SelectItem>
                  {(subjects as any[]).map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.code} — {s.name_tg ?? s.name_ru}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[11.5px] font-semibold flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                <Users className="h-3.5 w-3.5" /> Гурӯҳ
              </Label>
              <Select value={grpId ?? "none"} onValueChange={(v) => setGrpId(v === "none" ? null : v)}>
                <SelectTrigger className="mt-1.5 h-11 rounded-xl text-[13px]">
                  <SelectValue placeholder="Танланг…" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— Барчаси —</SelectItem>
                  {(groups as any[]).map((g) => (
                    <SelectItem key={g.id} value={g.id}>{g.code} — {g.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {!isEdit && (
            <div className="flex justify-end pt-2">
              <Button
                onClick={() => setStep(2)}
                disabled={!step1OK}
                className="h-10 px-6 rounded-xl text-[13px] gap-1.5"
              >
                Давом <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          STEP 2  —  Settings   (also shown in edit mode)
      ════════════════════════════════════════════════════════════*/}
      {(step === 2 || isEdit) && (
        <div className="rounded-2xl p-6 md:p-8 space-y-6" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-3 pb-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: TONE.violet.bg }}>
              <Gauge className="h-4 w-4" style={{ color: TONE.violet.color }} />
            </div>
            <h3 className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Танзимоти тест</h3>
          </div>

          {/* Language */}
          <div>
            <Label className="text-[11.5px] font-semibold flex items-center gap-1.5 mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>
              <Globe className="h-3.5 w-3.5" /> Забони саволҳо
            </Label>
            <div className="flex gap-2">
              {LANG_META.map((l) => {
                const active = lang === l.id;
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setLang(l.id)}
                    className="flex-1 flex flex-col items-center gap-1 p-3 rounded-xl border-2 font-semibold text-[13px] transition-all"
                    style={active
                      ? { borderColor: TONE.violet.color, background: TONE.violet.bg, color: TONE.violet.color }
                      : { borderColor: "hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))" }}
                  >
                    <span className="text-lg">{l.flag}</span>
                    <span className="text-[12px]">{l.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Difficulty */}
          <div>
            <Label className="text-[11.5px] font-semibold mb-3 block" style={{ color: "hsl(var(--muted-foreground))" }}>Дараҷаи мушкилӣ</Label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {DIFFICULTY_META.map((d) => {
                const active = diff === d.id;
                const t = TONE[d.color];
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDiff(d.id)}
                    className="p-3 rounded-xl border-2 text-[13px] font-semibold transition-all text-left"
                    style={active
                      ? { borderColor: t.color, background: t.bg, color: t.color }
                      : { borderColor: "hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))" }}
                  >
                    <div className="h-1 rounded-full mb-2" style={{ width: d.width, background: active ? t.color : "hsl(var(--muted))" }} />
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Question types */}
          <div>
            <Label className="text-[11.5px] font-semibold mb-3 block" style={{ color: "hsl(var(--muted-foreground))" }}>
              Навъи саволҳо <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
            </Label>
            <div className="grid grid-cols-2 gap-2">
              {QTYPE_META.map((t) => {
                const active = qTypes.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleQType(t.id)}
                    className="flex items-center gap-3 p-4 rounded-xl border-2 font-semibold text-[13px] transition-all text-left"
                    style={active
                      ? { borderColor: TONE.violet.color, background: TONE.violet.bg, color: TONE.violet.color }
                      : { borderColor: "hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))" }}
                  >
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ background: active ? TONE.violet.color : "hsl(var(--muted))", color: active ? "#fff" : "hsl(var(--muted-foreground))" }}
                    >
                      {active ? <Check className="h-4 w-4" /> : <span className="text-[11px] font-bold">{t.id === "mcq" ? "A" : t.id === "true_false" ? "T/F" : t.id === "short_answer" ? "SA" : "D&D"}</span>}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-[13px] truncate">{t.label}</p>
                      <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{t.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Question count */}
          <div>
            <Label className="text-[11.5px] font-semibold mb-3 flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
              <Hash className="h-3.5 w-3.5" /> Шумораи саволҳо
            </Label>
            <div className="grid grid-cols-4 gap-2">
              {[20, 50, 100, 150].map((n) => {
                const active = totalQ === n;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setTotalQ(n)}
                    className="h-11 rounded-xl font-bold text-[15px] border-2 transition-all"
                    style={active
                      ? { borderColor: TONE.violet.color, background: TONE.violet.color, color: "#fff" }
                      : { borderColor: "hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))" }}
                  >
                    {n}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2 mt-2">
              <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" style={{ color: TONE.amber.color }} />
              <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Саволҳои зиёд → вақти бештар лозим аст</p>
            </div>
          </div>

          {/* Time limit */}
          <div>
            <div className="flex justify-between items-center mb-3">
              <Label className="text-[11.5px] font-semibold flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                <Clock className="h-3.5 w-3.5" /> Ҳадди вақт
              </Label>
              <span className="text-[13px] font-bold px-3 py-0.5 rounded-full" style={{ color: TONE.violet.color, background: TONE.violet.bg, border: `1px solid ${TONE.violet.border}` }}>
                {timeLim} дақ.
              </span>
            </div>
            <Slider
              value={[timeLim]}
              onValueChange={([v]) => setTimeLim(v)}
              min={10} max={240} step={10}
            />
            <div className="flex justify-between text-[10px] mt-1 font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
              <span>10 дақ.</span><span>240 дақ.</span>
            </div>
          </div>

          {/* Passing score */}
          <div>
            <div className="flex justify-between items-center mb-3">
              <Label className="text-[11.5px] font-semibold flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                <Target className="h-3.5 w-3.5" /> Балли гузариш
              </Label>
              {(() => {
                const t = passing >= 70 ? TONE.emerald : passing >= 50 ? TONE.amber : TONE.rose;
                return (
                  <span className="text-[13px] font-bold px-3 py-0.5 rounded-full" style={{ color: t.color, background: t.bg, border: `1px solid ${t.border}` }}>
                    {passing}%
                  </span>
                );
              })()}
            </div>
            <Slider
              value={[passing]}
              onValueChange={([v]) => setPassing(v)}
              min={10} max={100} step={5}
            />
          </div>

          {/* Max attempts */}
          <div>
            <Label className="text-[11.5px] font-semibold mb-3 flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
              <RefreshCcw className="h-3.5 w-3.5" /> Шумораи кӯшишҳо
            </Label>
            <div className="flex gap-2">
              {[1, 2, 3, 5].map((n) => {
                const active = maxAtt === n;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setMaxAtt(n)}
                    className="w-12 h-10 rounded-xl font-bold text-[13px] border-2 transition-all"
                    style={active
                      ? { borderColor: TONE.violet.color, background: TONE.violet.color, color: "#fff" }
                      : { borderColor: "hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))" }}
                  >
                    {n}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Toggle switches */}
          <div className="space-y-3 pt-4" style={{ borderTop: "1px solid hsl(var(--border))" }}>
            {[
              { icon: Shuffle,  label: "Омехтани саволҳо",           val: shuffQ,   set: setShuffQ   },
              { icon: Shuffle,  label: "Омехтани вариантҳо",          val: shuffO,   set: setShuffO   },
              { icon: Eye,      label: "Натиҷаро фавран нишон додан", val: showRes,  set: setShowRes  },
            ].map(({ icon: Icon, label, val, set }, i) => (
              <div key={i} className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                  <span className="text-[13px] font-medium" style={{ color: "hsl(var(--foreground))" }}>{label}</span>
                </div>
                <Switch checked={val} onCheckedChange={set} />
              </div>
            ))}
          </div>

          {!isEdit && (
            <div className="flex justify-between pt-2">
              <Button variant="outline" onClick={() => setStep(1)} className="h-10 px-5 rounded-xl text-[13px] gap-1.5">
                <ChevronLeft className="h-4 w-4" /> Бозгашт
              </Button>
              <Button
                onClick={() => setStep(3)}
                disabled={!step2OK}
                className="h-10 px-6 rounded-xl text-[13px] gap-1.5"
              >
                Давом <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          STEP 3  —  PDF Upload + Summary  (create only)
      ════════════════════════════════════════════════════════════*/}
      {step === 3 && !isEdit && (
        <div className="space-y-5">
          {/* PDF Card */}
          <div className="rounded-2xl p-6 md:p-8" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3 mb-5 pb-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: TONE.violet.bg }}>
                <FileText className="h-4 w-4" style={{ color: TONE.violet.color }} />
              </div>
              <div>
                <h3 className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>PDF Манба</h3>
                <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>AI аз ин мавод саволҳо месозад</p>
              </div>
            </div>

            {/* Drop zone */}
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => !pdfFile && fileRef.current?.click()}
              onMouseEnter={(e) => { if (!pdfFile && !dragOver) e.currentTarget.style.borderColor = TONE.violet.border; }}
              onMouseLeave={(e) => { if (!pdfFile && !dragOver) e.currentTarget.style.borderColor = "hsl(var(--border))"; }}
              className={cn(
                "flex flex-col items-center justify-center min-h-[200px] rounded-2xl border-2 border-dashed transition-all duration-200",
                pdfFile ? "cursor-default" : "cursor-pointer",
                dragOver && "scale-[1.01]"
              )}
              style={{
                borderColor: dragOver ? TONE.violet.color : pdfFile ? TONE.emerald.border : "hsl(var(--border))",
                background: dragOver ? TONE.violet.bg : pdfFile ? TONE.emerald.bg : "hsl(var(--muted)/0.3)",
              }}
            >
              <input
                ref={fileRef}
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFilePick(f); }}
              />

              {pdfFile ? (
                <div className="flex flex-col items-center text-center p-8 gap-3">
                  <div className="w-14 h-14 rounded-2xl flex items-center justify-center" style={{ background: TONE.emerald.bg }}>
                    <FileText className="h-7 w-7" style={{ color: TONE.emerald.color }} />
                  </div>
                  <div>
                    <p className="font-bold text-[15px] truncate max-w-[260px]" style={{ color: "hsl(var(--foreground))" }}>{pdfFile.name}</p>
                    <div className="flex items-center justify-center gap-2 mt-1.5">
                      <Badge className="border-none font-semibold text-[11px]" style={{ background: TONE.emerald.bg, color: TONE.emerald.color }}>
                        {(pdfFile.size / 1024 / 1024).toFixed(2)} MB
                      </Badge>
                      <Badge className="border-none font-semibold text-[11px]" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>PDF</Badge>
                    </div>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); setPdfFile(null); }}
                    className="flex items-center gap-1.5 text-[12px] font-semibold transition-colors"
                    style={{ color: "hsl(var(--muted-foreground))" }}
                    onMouseEnter={(e) => { e.currentTarget.style.color = TONE.rose.color; }}
                    onMouseLeave={(e) => { e.currentTarget.style.color = "hsl(var(--muted-foreground))"; }}
                  >
                    <X className="h-3.5 w-3.5" /> Файлро иваз кунед
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center text-center p-10 gap-4">
                  <div
                    className="w-16 h-16 rounded-full flex items-center justify-center transition-all duration-200"
                    style={dragOver
                      ? { background: TONE.violet.bg, transform: "scale(1.1)" }
                      : { background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                  >
                    <UploadCloud className="h-8 w-8 transition-colors" style={{ color: dragOver ? TONE.violet.color : "hsl(var(--muted-foreground))" }} />
                  </div>
                  <div>
                    <p className="font-bold text-[15px]" style={{ color: "hsl(var(--foreground))" }}>PDF файлро ин ҷо партоед</p>
                    <p className="text-[13px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                      ё <span className="font-semibold underline underline-offset-2" style={{ color: TONE.violet.color }}>барои интихоб пахш кунед</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                    <span>📄 Ҳадди аксар 250 саҳифа</span>
                    <span>•</span>
                    <span>💾 То 30 MB</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Summary */}
          <div className="rounded-2xl p-5" style={{ background: TONE.violet.bg, border: `1px solid ${TONE.violet.border}` }}>
            <p className="font-bold mb-3 flex items-center gap-2 text-[13px]" style={{ color: "hsl(var(--foreground))" }}>
              <Sparkles className="h-4 w-4" style={{ color: TONE.violet.color }} /> Хулосаи тест
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { label: "Номи тест",      value: title || "—" },
                { label: "Забон",           value: LANG_META.find(l => l.id === lang)?.label ?? "—" },
                { label: "Мушкилӣ",         value: DIFFICULTY_META.find(d => d.id === diff)?.label ?? "—" },
                { label: "Саволҳо",         value: `${totalQ} дона` },
                { label: "Вақт",            value: `${timeLim} дақ.` },
                { label: "Балли гузариш",   value: `${passing}%` },
              ].map(({ label, value }) => (
                <div key={label} className="rounded-xl px-3 py-2" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                  <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</p>
                  <p className="text-[13px] font-semibold truncate mt-0.5" style={{ color: "hsl(var(--foreground))" }}>{value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Nav */}
          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep(2)} className="h-12 px-6 rounded-xl text-[13px] gap-1.5">
              <ChevronLeft className="h-4 w-4" /> Бозгашт
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={busy || !step3OK}
              className="h-12 px-8 rounded-xl font-semibold gap-2 text-white text-[14px] hover:opacity-90 transition-opacity disabled:opacity-40"
              style={{ background: TONE.violet.color }}
            >
              {busy
                ? <><Loader2 className="h-4.5 w-4.5 animate-spin" /> Тавлид мешавад...</>
                : <><Sparkles className="h-4.5 w-4.5" /> Бо AI тавлид кунед</>}
            </Button>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          EDIT MODE — save/cancel buttons
      ════════════════════════════════════════════════════════════*/}
      {isEdit && (
        <div className="flex justify-between pt-2">
          <Button
            variant="outline"
            onClick={() => navigate(`${basePath}/quizzes/${editId}`)}
            className="h-11 px-6 rounded-xl text-[13px] gap-1.5"
          >
            Бекор кардан
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={busy || !step1OK || !step2OK}
            className="h-11 px-6 rounded-xl text-[13px] gap-1.5"
          >
            {busy
              ? <><Loader2 className="h-4 w-4 animate-spin" /> Захира мешавад...</>
              : <><Check className="h-4 w-4" /> Тағйиротро захира кунед</>}
          </Button>
        </div>
      )}
    </div>
  );
}
