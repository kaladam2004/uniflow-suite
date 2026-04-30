import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { UploadCloud, Loader2, Sparkles, FileText } from "lucide-react";
import { toast } from "sonner";

type QType = "mcq" | "true_false" | "short_answer" | "drag_drop";

export default function TeacherQuizBuilderPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [language, setLanguage] = useState<"tg" | "ru" | "en">("tg");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard" | "mixed">("medium");
  const [totalQ, setTotalQ] = useState(10);
  const [timeLimit, setTimeLimit] = useState(30);
  const [passingScore, setPassingScore] = useState(50);
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [groupId, setGroupId] = useState<string | null>(null);
  const [questionTypes, setQuestionTypes] = useState<QType[]>(["mcq"]);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { data: subjects } = useQuery({
    queryKey: ["teacher-subjects", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_loads")
        .select("subject_id, subjects(id, code, name)")
        .eq("teacher_id", user!.id);
      const seen = new Set<string>();
      return (data ?? [])
        .map((r: any) => r.subjects)
        .filter((s: any) => s && !seen.has(s.id) && seen.add(s.id));
    },
    enabled: !!user,
  });

  const { data: groups } = useQuery({
    queryKey: ["teacher-groups", user?.id],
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
    enabled: !!user,
  });

  const toggleType = (t: QType) => {
    setQuestionTypes((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]
    );
  };

  const handleGenerate = async () => {
    if (!user) return;
    if (!title.trim()) return toast.error("Сарлавҳаро нависед");
    if (!pdfFile) return toast.error("PDF интихоб кунед");
    if (questionTypes.length === 0) return toast.error("Ақалан як навъи савол интихоб кунед");
    if (pdfFile.type !== "application/pdf") return toast.error("Танҳо PDF қабул карда мешавад");
    if (pdfFile.size > 20 * 1024 * 1024) return toast.error("Андозаи файл то 20MB бошад");

    setSubmitting(true);
    try {
      // 1. Create draft quiz_set
      const { data: created, error: createErr } = await supabase
        .from("quiz_sets")
        .insert({
          title,
          description: description || null,
          subject_id: subjectId,
          group_id: groupId,
          language,
          difficulty,
          status: "draft",
          total_questions: totalQ,
          time_limit_min: timeLimit,
          passing_score: passingScore,
          question_types: questionTypes,
          created_by: user.id,
        })
        .select()
        .single();

      if (createErr) throw createErr;

      // 2. Upload PDF
      const path = `${user.id}/${created.id}/${Date.now()}-${pdfFile.name}`;
      const { error: upErr } = await supabase.storage
        .from("quiz-pdfs")
        .upload(path, pdfFile, { contentType: "application/pdf" });
      if (upErr) throw upErr;

      await supabase
        .from("quiz_sets")
        .update({ pdf_path: path, pdf_filename: pdfFile.name })
        .eq("id", created.id);

      // 3. Invoke AI generator
      toast.info("AI дар ҳоли тавлиди саволҳо... (метавонад 30-60 сония гирад)");
      const { data: genData, error: genErr } = await supabase.functions.invoke(
        "ai-quiz-generate",
        { body: { quiz_set_id: created.id } }
      );
      if (genErr) throw genErr;
      if (genData?.error) throw new Error(genData.error);

      toast.success(`${genData.generated} савол тавлид шуд!`);
      navigate(`/teacher/quizzes/${created.id}`);
    } catch (e: any) {
      console.error(e);
      toast.error(e.message ?? "Хатогӣ");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <PageHeader
        title="Тести нави AI"
        description="PDF-и худро бор кунед, AI 3 навъи савол месозад"
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Маълумоти асосӣ</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="title">Сарлавҳа *</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Масалан: Назарияи қатъият — фасли 3"
              maxLength={200}
            />
          </div>
          <div>
            <Label htmlFor="desc">Тавсиф</Label>
            <Textarea
              id="desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              maxLength={500}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Фан</Label>
              <Select value={subjectId ?? ""} onValueChange={(v) => setSubjectId(v || null)}>
                <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  {(subjects ?? []).map((s: any) => (
                    <SelectItem key={s.id} value={s.id}>{s.code} — {s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Гурӯҳ</Label>
              <Select value={groupId ?? ""} onValueChange={(v) => setGroupId(v || null)}>
                <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  {(groups ?? []).map((g: any) => (
                    <SelectItem key={g.id} value={g.id}>{g.code}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Танзимоти тест</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label>Забон</Label>
              <Select value={language} onValueChange={(v: any) => setLanguage(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="tg">Тоҷикӣ</SelectItem>
                  <SelectItem value="ru">Русӣ</SelectItem>
                  <SelectItem value="en">English</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Дараҷа</Label>
              <Select value={difficulty} onValueChange={(v: any) => setDifficulty(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="easy">Осон</SelectItem>
                  <SelectItem value="medium">Миёна</SelectItem>
                  <SelectItem value="hard">Душвор</SelectItem>
                  <SelectItem value="mixed">Омехта</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Балли қабул (%)</Label>
              <Input
                type="number"
                min={1}
                max={100}
                value={passingScore}
                onChange={(e) => setPassingScore(Number(e.target.value))}
              />
            </div>
          </div>

          <div>
            <Label>Шумораи саволҳо: {totalQ}</Label>
            <Slider
              value={[totalQ]}
              onValueChange={([v]) => setTotalQ(v)}
              min={5}
              max={30}
              step={1}
              className="mt-2"
            />
          </div>

          <div>
            <Label>Маҳдудияти вақт: {timeLimit} дақиқа</Label>
            <Slider
              value={[timeLimit]}
              onValueChange={([v]) => setTimeLimit(v)}
              min={5}
              max={180}
              step={5}
              className="mt-2"
            />
          </div>

          <div>
            <Label className="mb-2 block">Навъҳои савол *</Label>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {([
                { id: "mcq", label: "MCQ (4 вариант)" },
                { id: "true_false", label: "Дуруст / Нодуруст" },
                { id: "short_answer", label: "Ҷавоби кӯтоҳ" },
                { id: "drag_drop", label: "Drag & Drop" },
              ] as { id: QType; label: string }[]).map((t) => (
                <label
                  key={t.id}
                  className={`flex items-center gap-2 rounded-md border p-3 cursor-pointer transition ${
                    questionTypes.includes(t.id) ? "border-primary bg-primary/5" : "border-border"
                  }`}
                >
                  <Checkbox
                    checked={questionTypes.includes(t.id)}
                    onCheckedChange={() => toggleType(t.id)}
                  />
                  <span className="text-sm">{t.label}</span>
                </label>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Манбаи маълумот (PDF) *</CardTitle>
          <CardDescription>То 20MB. Матн чӣ қадар равшан, тест ҳамон қадар хубтар.</CardDescription>
        </CardHeader>
        <CardContent>
          <label className="flex flex-col items-center justify-center w-full h-40 rounded-md border-2 border-dashed cursor-pointer hover:border-primary/50 transition">
            <input
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
            />
            {pdfFile ? (
              <div className="flex items-center gap-2 text-sm">
                <FileText className="h-5 w-5 text-primary" />
                <span className="font-medium">{pdfFile.name}</span>
                <span className="text-muted-foreground">
                  ({(pdfFile.size / 1024 / 1024).toFixed(2)} MB)
                </span>
              </div>
            ) : (
              <div className="text-center">
                <UploadCloud className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">PDF-ро инҷо клик ё кашед</p>
              </div>
            )}
          </label>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => navigate("/teacher/quizzes")} disabled={submitting}>
          Бекор кардан
        </Button>
        <Button onClick={handleGenerate} disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Тавлид...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4 mr-2" />
              Тест бо AI созед
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
