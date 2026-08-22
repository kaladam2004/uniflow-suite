import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PremiumCard } from "@/components/ui/PremiumCard";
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

/* ─── Component ──────────────────────────────────────────────── */
export default function TeacherQuizBuilderPage() {
  const { user }  = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();
  // Shared with /test-center/ai-builder and /test-center/quizzes/:id/edit
  // (test_center_admin) — keep post-save navigation within the current prefix.
  const basePath  = location.pathname.startsWith("/test-center") ? "/test-center" : "/teacher";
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

  /* ── Supabase queries ── */
  const { data: subjects = [] } = useQuery({
    queryKey: ["teacher-subjects", user?.id],
    enabled: !!user,
    queryFn: async () => {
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
    queryKey: ["teacher-groups", user?.id],
    enabled: !!user,
    queryFn: async () => {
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
        <Loader2 className="h-10 w-10 animate-spin text-violet-500" />
        <p className="text-sm text-slate-500 font-semibold">Маълумот бор карда мешавад...</p>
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

    return (
      <div className="flex items-center justify-center min-h-[calc(100vh-140px)] px-4">
        <div className="w-full max-w-md">
          <PremiumCard className="p-10 text-center border border-slate-100">

            {/* Animated icon */}
            <div className={cn(
              "w-24 h-24 rounded-full mx-auto mb-8 flex items-center justify-center shadow-lg",
              isDone ? "bg-emerald-100" : isError ? "bg-rose-100" : "bg-violet-100"
            )}>
              {isDone  ? <CheckCircle2 className="h-12 w-12 text-emerald-600" /> :
               isError ? <XCircle      className="h-12 w-12 text-rose-600"    /> : (
                <div className="animate-spin">
                  <BrainCircuit className="h-12 w-12 text-violet-600" />
                </div>
              )}
            </div>

            <h2 className={cn(
              "text-2xl font-black mb-2",
              isDone ? "text-emerald-700" : isError ? "text-rose-700" : "text-slate-900"
            )}>
              {phaseInfo.label}
            </h2>
            <p className="text-slate-500 text-sm mb-8 min-h-[1.25rem]">
              {isError ? "" : phaseInfo.sub}
            </p>

            {/* Error detail */}
            {isError && genError && (
              <div className="text-left bg-rose-50 border border-rose-100 rounded-xl p-4 mb-6">
                <p className="text-xs font-black text-rose-700 uppercase tracking-wider mb-1">Хатогӣ</p>
                <p className="text-sm text-rose-800 leading-relaxed">{genError}</p>
              </div>
            )}

            {/* Phase steps */}
            {!isError && (
              <div className="space-y-2.5 mb-8 text-left">
                {orderedPhases.map((phase, i) => {
                  const isComplete = isDone || i < curIdx;
                  const isCurrent  = !isDone && i === curIdx;
                  const label      = GEN_PHASES.find(p => p.key === phase)?.label ?? "";

                  return (
                    <div
                      key={phase}
                      className={cn(
                        "flex items-center gap-3 px-4 py-3 rounded-xl border transition-all duration-500",
                        isComplete ? "bg-emerald-50 border-emerald-100" :
                        isCurrent  ? "bg-violet-50 border-violet-200 shadow-sm" :
                        "bg-slate-50 border-transparent opacity-40"
                      )}
                    >
                      <div className={cn(
                        "w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0",
                        isComplete ? "bg-emerald-500" : isCurrent ? "bg-violet-600" : "bg-slate-300"
                      )}>
                        {isComplete ? (
                          <Check className="h-3.5 w-3.5 text-white" />
                        ) : isCurrent ? (
                          <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <span className="text-[10px] font-black text-white">{i + 1}</span>
                        )}
                      </div>
                      <span className={cn(
                        "text-sm font-bold",
                        isComplete ? "text-emerald-700" : isCurrent ? "text-violet-700" : "text-slate-400"
                      )}>
                        {label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Progress bar */}
            {!isDone && !isError && (
              <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden mb-6">
                <div
                  className="h-full bg-gradient-to-r from-violet-500 to-purple-600 rounded-full transition-all duration-1000"
                  style={{ width: curIdx === 0 ? "15%" : curIdx === 1 ? "50%" : "80%" }}
                />
              </div>
            )}

            {/* Done CTA */}
            {isDone && (
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-50 border border-emerald-100 mb-2">
                  <Zap className="h-4 w-4 text-emerald-600" />
                  <span className="text-sm font-black text-emerald-700">{genCount} савол тавлид шуд!</span>
                </div>
                <Button
                  onClick={() => navigate(`${basePath}/quizzes/${genId}`)}
                  className="w-full h-14 rounded-xl font-black gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-base"
                >
                  <ArrowRight className="h-5 w-5" /> Тестро дидан
                </Button>
              </div>
            )}

            {/* Error CTA */}
            {isError && (
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={() => { setGenPhase(null); setBusy(false); setGenError(null); }}
                  className="flex-1 h-12 rounded-xl font-bold"
                >
                  <ChevronLeft className="h-4 w-4 mr-1" /> Бозгашт
                </Button>
                {genId && (
                  <Button
                    onClick={() => navigate(`${basePath}/quizzes/${genId}`)}
                    className="flex-1 h-12 rounded-xl font-bold bg-slate-800 text-white"
                  >
                    Тестро дидан
                  </Button>
                )}
              </div>
            )}
          </PremiumCard>
        </div>
      </div>
    );
  }

  /* ─────────────────────────────────────────────────────────────
     MAIN FORM
  ──────────────────────────────────────────────────────────────*/
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pb-24 pt-2 space-y-6 animate-in fade-in duration-300">

      {/* ── Page title ── */}
      <div className="flex items-center gap-4">
        <div
          className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0"
          style={{ background: "var(--gradient-primary)" }}
        >
          {isEdit ? <Pencil className="h-6 w-6 text-white" /> : <BrainCircuit className="h-6 w-6 text-white" />}
        </div>
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            {isEdit ? "Таҳрири тест" : "Тавлиди тест бо AI"}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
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
                  step === s.num ? "bg-violet-50" : step < s.num ? "opacity-40 cursor-default" : "hover:bg-slate-50 cursor-pointer"
                )}
              >
                <div className={cn(
                  "w-7 h-7 rounded-full flex items-center justify-center text-xs font-black flex-shrink-0",
                  step > s.num  ? "bg-emerald-500 text-white" :
                  step === s.num ? "text-white" : "bg-slate-200 text-slate-400"
                )} style={step === s.num ? { background: "var(--gradient-primary)" } : {}}>
                  {step > s.num ? <Check className="h-3.5 w-3.5" /> : s.num}
                </div>
                <div className="hidden sm:block">
                  <p className={cn("text-sm font-black leading-tight", step === s.num ? "text-violet-700" : "text-slate-500")}>
                    {s.label}
                  </p>
                  <p className="text-[10px] text-slate-400">{s.desc}</p>
                </div>
              </button>
              {i < STEPS.length - 1 && (
                <div className={cn(
                  "h-px flex-1 mx-1 transition-colors duration-500",
                  step > s.num ? "bg-emerald-400" : "bg-slate-200"
                )} />
              )}
            </div>
          ))}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          STEP 1  —  Basic Info   (also shown in edit mode)
      ════════════════════════════════════════════════════════════*/}
      {(step === 1 || isEdit) && (
        <PremiumCard className="p-6 md:p-8 border border-slate-100 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="w-8 h-8 rounded-xl bg-violet-100 flex items-center justify-center">
              <BookOpen className="h-4 w-4 text-violet-600" />
            </div>
            <h3 className="text-base font-black text-slate-800">Маълумоти асосӣ</h3>
          </div>

          {/* Title */}
          <div>
            <Label className="font-bold text-sm text-slate-700">
              Тест номи <span className="text-rose-500">*</span>
            </Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Масалан: Физика — Кинематика (боби 3) аз рӯи тест"
              maxLength={200}
              className="mt-1.5 h-12 bg-slate-50 border-slate-200 focus-visible:ring-violet-400 rounded-xl"
            />
            <p className="text-[11px] text-slate-400 mt-1">{title.length}/200</p>
          </div>

          {/* Description */}
          <div>
            <Label className="font-bold text-sm text-slate-700">Тавсиф</Label>
            <Textarea
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="Мақсади тест ё маълумоти иловагӣ..."
              className="mt-1.5 bg-slate-50 border-slate-200 focus-visible:ring-violet-400 rounded-xl resize-none"
            />
          </div>

          {/* Subject + Group */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label className="font-bold text-sm text-slate-700 flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5 text-violet-400" /> Фан
              </Label>
              <Select value={subjId ?? "none"} onValueChange={(v) => setSubjId(v === "none" ? null : v)}>
                <SelectTrigger className="mt-1.5 h-12 bg-slate-50 border-slate-200 rounded-xl">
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
              <Label className="font-bold text-sm text-slate-700 flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-violet-400" /> Гуруҳ
              </Label>
              <Select value={grpId ?? "none"} onValueChange={(v) => setGrpId(v === "none" ? null : v)}>
                <SelectTrigger className="mt-1.5 h-12 bg-slate-50 border-slate-200 rounded-xl">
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
                className="h-11 px-7 rounded-xl font-black gap-2 bg-slate-900 hover:bg-slate-800 text-white disabled:opacity-40"
              >
                Давом <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </PremiumCard>
      )}

      {/* ══════════════════════════════════════════════════════════
          STEP 2  —  Settings   (also shown in edit mode)
      ════════════════════════════════════════════════════════════*/}
      {(step === 2 || isEdit) && (
        <PremiumCard className="p-6 md:p-8 border border-slate-100 space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="w-8 h-8 rounded-xl bg-violet-100 flex items-center justify-center">
              <Gauge className="h-4 w-4 text-violet-600" />
            </div>
            <h3 className="text-base font-black text-slate-800">Танзимоти тест</h3>
          </div>

          {/* Language */}
          <div>
            <Label className="font-bold text-sm text-slate-700 flex items-center gap-1.5 mb-3">
              <Globe className="h-3.5 w-3.5 text-violet-400" /> Забони саволҳо
            </Label>
            <div className="flex gap-2">
              {LANG_META.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLang(l.id)}
                  className={cn(
                    "flex-1 flex flex-col items-center gap-1 p-3 rounded-xl border-2 font-bold text-sm transition-all",
                    lang === l.id
                      ? "border-violet-500 bg-violet-50 text-violet-700"
                      : "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
                  )}
                >
                  <span className="text-lg">{l.flag}</span>
                  <span className="text-xs">{l.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Difficulty */}
          <div>
            <Label className="font-bold text-sm text-slate-700 mb-3 block">Дараҷаи мушкилӣ</Label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {DIFFICULTY_META.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDiff(d.id)}
                  className={cn(
                    "p-3 rounded-xl border-2 text-sm font-bold transition-all text-left",
                    diff === d.id
                      ? d.color === "emerald" ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                      : d.color === "amber"   ? "border-amber-500 bg-amber-50 text-amber-700"
                      : d.color === "rose"    ? "border-rose-500 bg-rose-50 text-rose-700"
                      :                         "border-violet-500 bg-violet-50 text-violet-700"
                      : "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
                  )}
                >
                  <div className={cn(
                    "h-1 rounded-full mb-2",
                    diff === d.id
                      ? d.color === "emerald" ? "bg-emerald-400"
                      : d.color === "amber"   ? "bg-amber-400"
                      : d.color === "rose"    ? "bg-rose-400"
                      :                         "bg-violet-400"
                      : "bg-slate-200"
                  )} style={{ width: d.width }} />
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {/* Question types */}
          <div>
            <Label className="font-bold text-sm text-slate-700 mb-3 block">
              Навъи саволҳо <span className="text-rose-500">*</span>
            </Label>
            <div className="grid grid-cols-2 gap-2">
              {QTYPE_META.map((t) => {
                const active = qTypes.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleQType(t.id)}
                    className={cn(
                      "flex items-center gap-3 p-4 rounded-xl border-2 font-semibold text-sm transition-all text-left",
                      active ? "border-violet-500 bg-violet-50 text-violet-800" : "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
                    )}
                  >
                    <div className={cn(
                      "w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0",
                      active ? "bg-violet-600 text-white" : "bg-slate-100 text-slate-400"
                    )}>
                      {active ? <Check className="h-4 w-4" /> : <span className="text-xs font-black">{t.id === "mcq" ? "A" : t.id === "true_false" ? "T/F" : t.id === "short_answer" ? "SA" : "D&D"}</span>}
                    </div>
                    <div className="min-w-0">
                      <p className="font-black text-[13px] truncate">{t.label}</p>
                      <p className="text-[11px] text-slate-400">{t.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Question count */}
          <div>
            <Label className="font-bold text-sm text-slate-700 mb-3 flex items-center gap-1.5">
              <Hash className="h-3.5 w-3.5 text-violet-400" /> Шумораи саволҳо
            </Label>
            <div className="grid grid-cols-4 gap-2">
              {[20, 50, 100, 150].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setTotalQ(n)}
                  className={cn(
                    "h-11 rounded-xl font-black text-base border-2 transition-all",
                    totalQ === n
                      ? "border-violet-500 bg-violet-600 text-white shadow-md shadow-violet-500/20"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 mt-2">
              <AlertCircle className="h-3.5 w-3.5 text-amber-500 flex-shrink-0" />
              <p className="text-xs text-slate-400">Саволҳои зиёд → вақти бештар лозим аст</p>
            </div>
          </div>

          {/* Time limit */}
          <div>
            <div className="flex justify-between items-center mb-3">
              <Label className="font-bold text-sm text-slate-700 flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-violet-400" /> Ҳадди вақт
              </Label>
              <span className="text-sm font-black text-violet-700 bg-violet-50 border border-violet-100 px-3 py-0.5 rounded-full">
                {timeLim} дақ.
              </span>
            </div>
            <Slider
              value={[timeLim]}
              onValueChange={([v]) => setTimeLim(v)}
              min={10} max={240} step={10}
            />
            <div className="flex justify-between text-[10px] text-slate-400 mt-1 font-bold">
              <span>10 дақ.</span><span>240 дақ.</span>
            </div>
          </div>

          {/* Passing score */}
          <div>
            <div className="flex justify-between items-center mb-3">
              <Label className="font-bold text-sm text-slate-700 flex items-center gap-1.5">
                <Target className="h-3.5 w-3.5 text-violet-400" /> Балли гузариш
              </Label>
              <span className={cn(
                "text-sm font-black px-3 py-0.5 rounded-full border",
                passing >= 70 ? "text-emerald-700 bg-emerald-50 border-emerald-100" :
                passing >= 50 ? "text-amber-700 bg-amber-50 border-amber-100" :
                                "text-rose-700 bg-rose-50 border-rose-100"
              )}>
                {passing}%
              </span>
            </div>
            <Slider
              value={[passing]}
              onValueChange={([v]) => setPassing(v)}
              min={10} max={100} step={5}
            />
          </div>

          {/* Max attempts */}
          <div>
            <Label className="font-bold text-sm text-slate-700 mb-3 flex items-center gap-1.5">
              <RefreshCcw className="h-3.5 w-3.5 text-violet-400" /> Шумораи кӯшишҳо
            </Label>
            <div className="flex gap-2">
              {[1, 2, 3, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setMaxAtt(n)}
                  className={cn(
                    "w-12 h-10 rounded-xl font-black text-sm border-2 transition-all",
                    maxAtt === n ? "border-violet-500 bg-violet-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {/* Toggle switches */}
          <div className="space-y-3 pt-4 border-t border-slate-100">
            {[
              { icon: Shuffle,  label: "Омехтани саволҳо",           val: shuffQ,   set: setShuffQ   },
              { icon: Shuffle,  label: "Омехтани вариантҳо",          val: shuffO,   set: setShuffO   },
              { icon: Eye,      label: "Натиҷаро фавран нишон додан", val: showRes,  set: setShowRes  },
            ].map(({ icon: Icon, label, val, set }, i) => (
              <div key={i} className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 text-slate-400" />
                  <span className="text-sm font-semibold text-slate-700">{label}</span>
                </div>
                <Switch checked={val} onCheckedChange={set} />
              </div>
            ))}
          </div>

          {!isEdit && (
            <div className="flex justify-between pt-2">
              <Button variant="outline" onClick={() => setStep(1)} className="h-11 px-5 rounded-xl font-bold gap-2">
                <ChevronLeft className="h-4 w-4" /> Бозгашт
              </Button>
              <Button
                onClick={() => setStep(3)}
                disabled={!step2OK}
                className="h-11 px-7 rounded-xl font-black gap-2 bg-slate-900 hover:bg-slate-800 text-white disabled:opacity-40"
              >
                Давом <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </PremiumCard>
      )}

      {/* ══════════════════════════════════════════════════════════
          STEP 3  —  PDF Upload + Summary  (create only)
      ════════════════════════════════════════════════════════════*/}
      {step === 3 && !isEdit && (
        <div className="space-y-5">
          {/* PDF Card */}
          <PremiumCard className="p-6 md:p-8 border border-slate-100">
            <div className="flex items-center gap-3 mb-5 pb-4 border-b border-slate-100">
              <div className="w-8 h-8 rounded-xl bg-violet-100 flex items-center justify-center">
                <FileText className="h-4 w-4 text-violet-600" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-800">PDF Манба</h3>
                <p className="text-xs text-slate-500">AI аз ин мавод саволҳо месозад</p>
              </div>
            </div>

            {/* Drop zone */}
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => !pdfFile && fileRef.current?.click()}
              className={cn(
                "flex flex-col items-center justify-center min-h-[200px] rounded-2xl border-2 border-dashed transition-all duration-200",
                dragOver      ? "border-violet-500 bg-violet-50 scale-[1.01]" :
                pdfFile       ? "border-emerald-400 bg-emerald-50/40 cursor-default" :
                                "border-slate-200 hover:border-violet-400 hover:bg-violet-50/10 bg-slate-50/30 cursor-pointer"
              )}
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
                  <div className="w-14 h-14 rounded-2xl bg-emerald-100 flex items-center justify-center">
                    <FileText className="h-7 w-7 text-emerald-600" />
                  </div>
                  <div>
                    <p className="font-black text-slate-800 text-base truncate max-w-[260px]">{pdfFile.name}</p>
                    <div className="flex items-center justify-center gap-2 mt-1.5">
                      <Badge className="bg-emerald-50 text-emerald-700 border-none font-bold text-xs">
                        {(pdfFile.size / 1024 / 1024).toFixed(2)} MB
                      </Badge>
                      <Badge className="bg-slate-100 text-slate-600 border-none font-bold text-xs">PDF</Badge>
                    </div>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); setPdfFile(null); }}
                    className="flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-rose-500 transition-colors"
                  >
                    <X className="h-3.5 w-3.5" /> Файлро иваз кунед
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center text-center p-10 gap-4">
                  <div className={cn(
                    "w-16 h-16 rounded-full flex items-center justify-center transition-all duration-200",
                    dragOver ? "bg-violet-200 scale-110" : "bg-white border border-slate-200 shadow-sm"
                  )}>
                    <UploadCloud className={cn("h-8 w-8 transition-colors", dragOver ? "text-violet-600" : "text-slate-400")} />
                  </div>
                  <div>
                    <p className="font-black text-slate-700 text-base">PDF файлро ин ҷо партоед</p>
                    <p className="text-sm text-slate-500 mt-1">
                      ё <span className="text-violet-600 font-bold underline underline-offset-2">барои интихоб пахш кунед</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-400 font-semibold">
                    <span>📄 Ҳадди аксар 250 саҳифа</span>
                    <span>•</span>
                    <span>💾 То 30 MB</span>
                  </div>
                </div>
              )}
            </div>
          </PremiumCard>

          {/* Summary */}
          <PremiumCard className="p-5 border border-violet-100 bg-violet-50/20">
            <p className="font-black text-slate-700 mb-3 flex items-center gap-2 text-sm">
              <Sparkles className="h-4 w-4 text-violet-500" /> Хулосаи тест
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
                <div key={label} className="rounded-xl bg-white border border-slate-100 px-3 py-2">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">{label}</p>
                  <p className="text-sm font-bold text-slate-700 truncate mt-0.5">{value}</p>
                </div>
              ))}
            </div>
          </PremiumCard>

          {/* Nav */}
          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep(2)} className="h-14 px-6 rounded-xl font-bold gap-2">
              <ChevronLeft className="h-4 w-4" /> Бозгашт
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={busy || !step3OK}
              className="h-14 px-10 rounded-xl font-black gap-2 text-white text-base disabled:opacity-40 shadow-xl shadow-violet-500/20"
              style={{ background: "var(--gradient-primary)" }}
            >
              {busy
                ? <><Loader2 className="h-5 w-5 animate-spin" /> Тавлид мешавад...</>
                : <><Sparkles className="h-5 w-5" /> Бо AI тавлид кунед</>}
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
            className="h-14 px-6 rounded-xl font-bold gap-2 border-slate-200"
          >
            Бекор кардан
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={busy || !step1OK || !step2OK}
            className="h-14 px-10 rounded-xl font-black gap-2 bg-violet-600 hover:bg-violet-700 text-white shadow-lg shadow-violet-500/20 disabled:opacity-40"
          >
            {busy
              ? <><Loader2 className="h-5 w-5 animate-spin" /> Захира мешавад...</>
              : <><Check className="h-5 w-5" /> Тағйиротро захира кунед</>}
          </Button>
        </div>
      )}
    </div>
  );
}
