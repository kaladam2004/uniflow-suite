// 5-step Syllabus AI Wizard:
// 1) Inputs  →  2) Sources (library books)  →  3) AI generation  →  4) Edit  →  5) Submit for approval
import { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Card } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sparkles, ArrowLeft, ArrowRight, Loader2, BookOpen, Check, Send, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  syllabus: any; // contains id, subject(name_tg, code, total_hours), group(name), teacher_id, semester
  onCompleted?: () => void;
}

type Step = 1 | 2 | 3 | 4 | 5;

const STEP_LABELS_TG = ["Маълумот", "Сарчашмаҳо", "Тавлид", "Таҳрир", "Тасдиқ"];

export default function SyllabusAIWizard({ open, onOpenChange, syllabus, onCompleted }: Props) {
  const qc = useQueryClient();
  const [step, setStep] = useState<Step>(1);

  // Step 1 — inputs
  const [descriptionInput, setDescriptionInput] = useState("");
  const [outcomeKnow, setOutcomeKnow] = useState("");
  const [outcomeAble, setOutcomeAble] = useState("");
  const [outcomeMaster, setOutcomeMaster] = useState("");
  const [targetLanguage, setTargetLanguage] = useState<"tg" | "ru" | "en">("tg");
  const [topics, setTopics] = useState<{ id: string; name: string; lecture_hours: number; practice_hours: number }[]>([]);
  const [weeks, setWeeks] = useState<number>(15);

  // Step 2 — sources
  const [selectedBookIds, setSelectedBookIds] = useState<string[]>([]);

  // Step 3 — generated draft
  const [generated, setGenerated] = useState<any>(null);
  const [detectedLang, setDetectedLang] = useState<string>("tg");

  // Available books (only ingested)
  const { data: books = [] } = useQuery({
    queryKey: ["library-books-ingested"],
    enabled: open && step === 2,
    queryFn: async () => {
      const { data } = await supabase
        .from("books")
        .select("id, title, author, ingestion_status, chunks_count")
        .eq("ingestion_status", "completed")
        .order("title");
      return data ?? [];
    },
  });

  const generate = useMutation({
    mutationFn: async () => {
      const payload = {
        syllabus_id: syllabus.id,
        subject_name: syllabus.subject?.name_tg ?? syllabus.title ?? "Unknown",
        subject_code: syllabus.subject?.code,
        total_hours: syllabus.subject?.total_hours,
        credits: syllabus.subject?.credits ?? 5,
        semester_label: syllabus.semester?.type,
        group_name: syllabus.group?.name,
        description_input: descriptionInput,
        target_language: targetLanguage,
        outcomes: { know: outcomeKnow, able: outcomeAble, master: outcomeMaster },
        manual_topics: topics,
        source_book_ids: selectedBookIds,
        weeks: topics.length > 0 ? topics.length : weeks,
      };
      const { data, error } = await supabase.functions.invoke("syllabus-generate", { body: payload });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      return data;
    },
    onSuccess: (data: any) => {
      setGenerated(data.generated ?? {});
      setDetectedLang(data.language ?? "tg");
      setStep(4);
      toast.success(`Тавлид шуд (${data.language})`);
    },
    onError: (e: any) => {
      toast.error(e.message ?? "Хато ҳангоми тавлид");
    },
  });

  const saveDraft = useMutation({
    mutationFn: async (submit: boolean) => {
      if (!generated) throw new Error("Маълумоти тавлидшуда нест");
      const payload: any = {
        title: generated.title ?? syllabus.subject?.name_tg,
        description: generated.section_iii_description?.summary ?? null,
        objectives: generated.objectives ?? null,
        section_iii_description: generated.section_iii_description ?? {},
        section_v_content: generated.section_v_content ?? {},
        section_vi_practice: generated.section_vi_practice ?? {},
        section_vii_coursework: generated.section_vii_coursework ?? {},
        section_viii_lab: generated.section_viii_lab ?? {},
        section_ix_literature: generated.section_ix_literature ?? {},
        section_x_technical: generated.section_x_technical ?? {},
        section_xi_methodology: generated.section_xi_methodology ?? {},
        section_xii_independent: generated.section_xii_independent ?? {},
        calendar_plan: generated.calendar_plan ?? [],
        source_book_ids: selectedBookIds,
        detected_language: detectedLang,
      };
      if (submit) {
        payload.status = "submitted";
        payload.submitted_at = new Date().toISOString();
      }
      const { error } = await supabase.from("syllabi").update(payload).eq("id", syllabus.id);
      if (error) throw error;
    },
    onSuccess: (_, submitted) => {
      qc.invalidateQueries({ queryKey: ["syllabi"] });
      toast.success(submitted ? "Барои тасдиқ фиристода шуд" : "Захира шуд");
      onCompleted?.();
      if (submitted) onOpenChange(false);
    },
    onError: (e: any) => toast.error(e.message),
  });

  const reset = () => {
    setStep(1); setDescriptionInput(""); setOutcomeKnow(""); setOutcomeAble(""); setOutcomeMaster("");
    setTopics([]); setSelectedBookIds([]); setGenerated(null); setWeeks(15);
  };

  const handleClose = (v: boolean) => {
    if (!v) reset();
    onOpenChange(v);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-indigo-600" />
            AI Тавлиди силлабус — {syllabus?.subject?.name_tg}
          </DialogTitle>
          {/* Progress bar */}
          <div className="flex items-center gap-2 pt-3">
            {STEP_LABELS_TG.map((label, i) => {
              const idx = (i + 1) as Step;
              const done = step > idx;
              const active = step === idx;
              return (
                <div key={label} className="flex items-center gap-2 flex-1">
                  <div className={cn(
                    "w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2",
                    done ? "bg-emerald-500 text-white border-emerald-500" :
                    active ? "bg-indigo-600 text-white border-indigo-600" :
                    "bg-slate-50 text-slate-400 border-slate-200"
                  )}>
                    {done ? <Check className="h-3 w-3" /> : idx}
                  </div>
                  <span className={cn("text-xs font-medium hidden sm:inline", active ? "text-indigo-600" : "text-slate-500")}>
                    {label}
                  </span>
                  {i < STEP_LABELS_TG.length - 1 && <div className="flex-1 h-0.5 bg-slate-100" />}
                </div>
              );
            })}
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto pr-2 space-y-4">
          {step === 1 && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Забони фан</Label>
                  <Select value={targetLanguage} onValueChange={(v: any) => setTargetLanguage(v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="tg">Тоҷикӣ</SelectItem>
                      <SelectItem value="ru">Русӣ</SelectItem>
                      <SelectItem value="en">English</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Тавсифи мухтасар</Label>
                  <Textarea
                    rows={1}
                    placeholder="Масалан: Курси асосии барномасозӣ..."
                    value={descriptionInput}
                    onChange={(e) => setDescriptionInput(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-4 border p-4 rounded-xl bg-slate-50/50">
                <Label className="text-base font-bold">Натиҷаҳои омӯзиш</Label>
                <div className="space-y-3">
                  <div className="space-y-1">
                     <Label className="text-xs text-slate-500">Донишҷӯ бояд ДОНАД (Знать):</Label>
                     <Input value={outcomeKnow} onChange={e => setOutcomeKnow(e.target.value)} placeholder="Асосҳои..." />
                  </div>
                  <div className="space-y-1">
                     <Label className="text-xs text-slate-500">Донишҷӯ бояд ТАВОНАД (Уметь):</Label>
                     <Input value={outcomeAble} onChange={e => setOutcomeAble(e.target.value)} placeholder="Ҳал кардани..." />
                  </div>
                  <div className="space-y-1">
                     <Label className="text-xs text-slate-500">Донишҷӯ бояд МАҲОРАТ ДОШТА БОШАД (Владеть):</Label>
                     <Input value={outcomeMaster} onChange={e => setOutcomeMaster(e.target.value)} placeholder="Усулҳои..." />
                  </div>
                </div>
              </div>

              <div className="space-y-4 border p-4 rounded-xl bg-slate-50/50">
                <div className="flex justify-between items-center">
                  <Label className="text-base font-bold">Мавзӯъҳо ва соатҳо</Label>
                  <Button variant="outline" size="sm" onClick={() => setTopics([...topics, { id: crypto.randomUUID(), name: "", lecture_hours: 2, practice_hours: 2 }])}>
                    <Plus className="h-4 w-4 mr-2" /> Иловаи мавзӯъ
                  </Button>
                </div>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {topics.map((t, idx) => (
                    <div key={t.id} className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-400 w-4">{idx + 1}.</span>
                      <Input className="flex-1" placeholder="Номи мавзӯъ..." value={t.name} onChange={e => {
                        const newT = [...topics]; newT[idx].name = e.target.value; setTopics(newT);
                      }} />
                      <Input type="number" className="w-20" placeholder="Лексия" value={t.lecture_hours} onChange={e => {
                        const newT = [...topics]; newT[idx].lecture_hours = Number(e.target.value); setTopics(newT);
                      }} />
                      <Input type="number" className="w-20" placeholder="Амалӣ" value={t.practice_hours} onChange={e => {
                        const newT = [...topics]; newT[idx].practice_hours = Number(e.target.value); setTopics(newT);
                      }} />
                      <Button variant="ghost" size="icon" className="text-red-500 hover:bg-red-50" onClick={() => setTopics(topics.filter((_, i) => i !== idx))}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                  {topics.length === 0 && (
                    <div className="space-y-2">
                      <p className="text-xs text-muted-foreground text-center py-2">Рӯйхати мавзӯъҳо холӣ аст. Шумо метавонед ба таври худкор тавлид кунед ё дастӣ илова кунед.</p>
                      <div className="flex items-center gap-2 justify-center">
                         <Label className="text-xs">Агар холӣ бошад, чанд ҳафта тавлид шавад?</Label>
                         <Input type="number" min={4} max={20} value={weeks} onChange={(e) => setWeeks(Math.max(4, Math.min(20, Number(e.target.value) || 15)))} className="w-20 h-8 text-xs" />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  Китобҳои сарчашмаро интихоб кунед (барои қисми V мазмун ва IX адабиёт).
                </p>
                <Badge variant="secondary">{selectedBookIds.length} интихоб</Badge>
              </div>
              {books.length === 0 ? (
                <Card className="p-8 text-center text-muted-foreground">
                  <BookOpen className="h-10 w-10 mx-auto mb-2 opacity-40" />
                  Дар китобхона китоби омодашуда нест.
                </Card>
              ) : (
                <div className="grid gap-2 max-h-96 overflow-y-auto">
                  {books.map((b: any) => {
                    const checked = selectedBookIds.includes(b.id);
                    return (
                      <Card key={b.id} className={cn("p-3 flex items-start gap-3 cursor-pointer hover:border-indigo-300", checked && "border-indigo-500 bg-indigo-50/40")}
                        onClick={() => {
                          setSelectedBookIds(prev => checked ? prev.filter(x => x !== b.id) : [...prev, b.id]);
                        }}>
                        <Checkbox checked={checked} className="mt-1" />
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm truncate">{b.title}</p>
                          <p className="text-xs text-muted-foreground truncate">{b.author ?? "—"} · {b.chunks_count ?? 0} қисм</p>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="py-12 flex flex-col items-center justify-center gap-4 text-center">
              {generate.isPending ? (
                <>
                  <Loader2 className="h-12 w-12 text-indigo-600 animate-spin" />
                  <p className="font-semibold">AI силлабусро тавлид мекунад...</p>
                  <p className="text-xs text-muted-foreground max-w-md">
                    Ин 20–60 сония вақт мегирад. Сарчашмаҳо хонда мешаванд, забон муайян мешавад, мазмун сохта мешавад.
                  </p>
                </>
              ) : (
                <>
                  <Sparkles className="h-12 w-12 text-indigo-600" />
                  <p className="font-semibold">Омода ба тавлид</p>
                  <p className="text-xs text-muted-foreground">{selectedBookIds.length} сарчашма · {weeks} ҳафта</p>
                  <Button onClick={() => generate.mutate()} className="bg-indigo-600 hover:bg-indigo-700">
                    <Sparkles className="h-4 w-4 mr-2" /> Оғози тавлид
                  </Button>
                </>
              )}
            </div>
          )}

          {step === 4 && generated && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Badge>Забон: {detectedLang.toUpperCase()}</Badge>
                <Badge variant="outline">{generated.calendar_plan?.length ?? 0} ҳафта</Badge>
              </div>

              <PreviewSection title="Унвон" content={generated.title} />
              <PreviewSection title="III. Тавсифи курс" content={generated.section_iii_description?.summary} />
              <PreviewSection title="Ҳадафҳо" content={generated.objectives} />

              <PreviewSection title="V. Мазмуни фан" pre={JSON.stringify(generated.section_v_content?.modules ?? [], null, 2)} />
              <PreviewSection title="IX. Адабиёт"
                pre={[
                  ...(generated.section_ix_literature?.main ?? []).map((x: string) => "• " + x),
                  ...(generated.section_ix_literature?.additional ?? []).map((x: string) => "+ " + x),
                ].join("\n")} />

              <PreviewSection title="Нақшаи тақвимӣ"
                pre={(generated.calendar_plan ?? [])
                  .map((w: any) => `Ҳафта ${w.week}: ${w.lecture_topic ?? ""} | амалӣ: ${w.practice_topic ?? ""}`)
                  .join("\n")} />

              <p className="text-xs text-muted-foreground">
                Метавонед қисмҳои дигарро баъдтар дар саҳифаи силлабус таҳрир кунед.
              </p>
            </div>
          )}

          {step === 5 && (
            <div className="py-8 text-center space-y-4">
              <Send className="h-12 w-12 mx-auto text-emerald-600" />
              <p className="font-semibold">Барои тасдиқ ба мудири кафедра фиристода шавад?</p>
              <p className="text-xs text-muted-foreground">Пас аз фиристодан, силлабус танҳо барои хондан мешавад то тасдиқ ё рад.</p>
            </div>
          )}
        </div>

        <DialogFooter className="flex justify-between border-t pt-3">
          <Button variant="ghost" onClick={() => step > 1 ? setStep((step - 1) as Step) : handleClose(false)}
            disabled={generate.isPending || saveDraft.isPending}>
            <ArrowLeft className="h-4 w-4 mr-1" /> {step === 1 ? "Бекор" : "Қафо"}
          </Button>

          <div className="flex gap-2">
            {step === 4 && (
              <Button variant="outline" onClick={() => saveDraft.mutate(false)} disabled={saveDraft.isPending}>
                Захира ҳамчун лоиҳа
              </Button>
            )}
            {step < 3 && (
              <Button onClick={() => setStep((step + 1) as Step)}>
                Минбаъд <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            )}
            {step === 3 && !generate.isPending && !generated && (
              <Button onClick={() => generate.mutate()} className="bg-indigo-600 hover:bg-indigo-700">
                <Sparkles className="h-4 w-4 mr-1" /> Тавлид
              </Button>
            )}
            {step === 4 && (
              <Button onClick={() => setStep(5)} className="bg-indigo-600 hover:bg-indigo-700">
                Минбаъд <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            )}
            {step === 5 && (
              <Button onClick={() => saveDraft.mutate(true)} disabled={saveDraft.isPending} className="bg-emerald-600 hover:bg-emerald-700">
                {saveDraft.isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Send className="h-4 w-4 mr-1" />}
                Фиристодан барои тасдиқ
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PreviewSection({ title, content, pre }: { title: string; content?: string; pre?: string }) {
  return (
    <Card className="p-3">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-400 mb-1">{title}</p>
      {content && <p className="text-sm whitespace-pre-wrap">{content}</p>}
      {pre && <pre className="text-xs whitespace-pre-wrap font-mono text-slate-600 max-h-48 overflow-y-auto">{pre}</pre>}
    </Card>
  );
}
