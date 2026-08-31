import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award, Plus, Search, Pencil, CheckCircle2, Target, TrendingUp,
  Loader2, X, Info, Layers,
} from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { initials } from "@/lib/utils";

export default function ExamOralEntryPage() {
  const { hasAnyRole } = useAuth();
  const canManage = hasAnyRole(["super_admin", "exam_manager", "teacher"]);
  const qc = useQueryClient();

  const [search, setSearch] = useState("");
  const [examFilter, setExamFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRow, setEditRow] = useState<any | null>(null);
  const [form, setForm] = useState({ exam_id: "", student_id: "", score: "", passed: true, notes: "" });

  const { data: results = [], isLoading } = useQuery({
    queryKey: ["exam-results-entry", examFilter],
    queryFn: async () => {
      let q = supabase
        .from("exam_results")
        .select(`
          id, score, passed, created_at, notes,
          exam:exams(id, title, exam_date, session, max_score, subject:subjects(name_tg), group:groups(name)),
          student:students(
            id, student_id_number,
            profile:profiles!students_profile_fkey(first_name, last_name, avatar_url)
          )
        `)
        .order("created_at", { ascending: false })
        .limit(200);
      if (examFilter !== "all") q = q.eq("exam_id", examFilter);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: exams = [] } = useQuery({
    queryKey: ["exams-for-entry"],
    queryFn: async () => {
      const { data } = await supabase
        .from("exams")
        .select("id, title, exam_date, session, group_id, max_score, subject:subjects(name_tg), group:groups(name)")
        .order("exam_date", { ascending: false })
        .limit(100);
      return data ?? [];
    },
  });

  const selectedExam = useMemo(
    () => (exams as any[]).find((e) => e.id === form.exam_id),
    [exams, form.exam_id]
  );

  const { data: groupStudents = [] } = useQuery({
    queryKey: ["students-for-exam", selectedExam?.group_id],
    enabled: !!selectedExam?.group_id,
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select("id, student_id_number, profile:profiles!students_profile_fkey(first_name, last_name)")
        .eq("group_id", selectedExam.group_id)
        .is("deleted_at", null)
        .eq("status", "active")
        .order("student_id_number");
      return data ?? [];
    },
  });

  const upsert = useMutation({
    mutationFn: async () => {
      const scoreNum = Number(form.score);
      const payload: any = {
        exam_id: form.exam_id,
        student_id: form.student_id,
        score: isNaN(scoreNum) ? null : scoreNum,
        passed: form.passed,
        notes: form.notes || null,
      };
      if (editRow) {
        const { error } = await supabase.from("exam_results").update(payload).eq("id", editRow.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("exam_results").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["exam-results-entry"] });
      toast.success(editRow ? "Натиҷа навсозӣ шуд" : "Натиҷа сабт шуд");
      closeDialog();
    },
    onError: (e: any) => toast.error(e.message),
  });

  const openCreate = () => {
    setEditRow(null);
    setForm({ exam_id: "", student_id: "", score: "", passed: true, notes: "" });
    setDialogOpen(true);
  };

  const openEdit = (row: any) => {
    setEditRow(row);
    setForm({
      exam_id: (row.exam as any)?.id ?? "",
      student_id: (row.student as any)?.id ?? "",
      score: String(row.score ?? ""),
      passed: row.passed ?? true,
      notes: row.notes ?? "",
    });
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditRow(null);
    setForm({ exam_id: "", student_id: "", score: "", passed: true, notes: "" });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return results as any[];
    return (results as any[]).filter((r) => {
      const name = `${(r.student as any)?.profile?.last_name ?? ""} ${(r.student as any)?.profile?.first_name ?? ""} ${(r.student as any)?.student_id_number ?? ""}`.toLowerCase();
      const exam = `${(r.exam as any)?.title ?? ""} ${(r.exam as any)?.subject?.name_tg ?? ""}`.toLowerCase();
      return name.includes(q) || exam.includes(q);
    });
  }, [results, search]);

  const passedCount = (results as any[]).filter((r) => r.passed).length;
  const avgScore =
    results.length > 0
      ? Math.round((results as any[]).reduce((s, r) => s + (r.score ?? 0), 0) / results.length)
      : 0;

  const SESSION_LABEL: Record<string, string> = {
    regular: "Асосӣ", retake1: "Так-1", retake2: "Так-2", commission: "Ком.",
  };

  return (
    <div className="space-y-5 w-full">

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Воридкунии натиҷаҳо</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Сабти ва навсозии натиҷаҳои имтиҳонҳои шифоҳӣ ва хаттӣ</p>
        </div>
        {canManage && (
          <Button size="sm" onClick={openCreate} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
            <Plus className="h-3.5 w-3.5" /> Натиҷаи нав
          </Button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {[
          { icon: Layers, label: "Ҷамъи натиҷаҳо", value: results.length, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
          { icon: CheckCircle2, label: "Муваффақона", value: passedCount, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
          { icon: TrendingUp, label: "Миёна бал", value: `${avgScore}%`, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              {isLoading ? (
                <Skeleton className="h-5 w-10" />
              ) : (
                <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
              )}
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* List */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <Award className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            Протоколи натиҷаҳо
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{filtered.length}</span>
          </h3>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <div className="flex items-center gap-2 p-1.5 rounded-xl" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
              <Search className="h-3.5 w-3.5 ml-1.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
              <input
                type="text"
                placeholder="Ҷустуҷӯи донишҷӯ ё имтиҳон..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full sm:w-[220px] h-7 px-1 text-[12.5px] bg-transparent border-0 outline-none"
                style={{ color: "hsl(var(--foreground))" }}
              />
              {search && (
                <button type="button" onClick={() => setSearch("")}
                  className="flex items-center text-[11px] px-1.5 py-1 rounded-lg transition-colors flex-shrink-0"
                  style={{ color: "hsl(var(--muted-foreground))" }}>
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
            <Select value={examFilter} onValueChange={setExamFilter}>
              <SelectTrigger className="h-9 w-full sm:w-[220px] rounded-xl text-[12.5px]">
                <SelectValue placeholder="Ҳама имтиҳонҳо" />
              </SelectTrigger>
              <SelectContent className="max-h-[300px]">
                <SelectItem value="all">Ҳама имтиҳонҳо</SelectItem>
                {(exams as any[]).map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.title ?? (e.subject as any)?.name_tg ?? "—"} · {(e.group as any)?.name ?? "—"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {isLoading ? (
          <div className="py-16 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</div>
        ) : filtered.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <Award className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Натиҷаҳо ёфт нашуданд</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {filtered.map((r: any) => {
              const profile = (r.student as any)?.profile;
              const exam = r.exam as any;
              return (
                <div
                  key={r.id}
                  className="group flex items-center gap-3.5 px-5 py-3.5 transition-colors flex-wrap"
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                >
                  <Avatar className="h-9 w-9 flex-shrink-0">
                    {profile?.avatar_url && <AvatarImage src={profile.avatar_url} alt="" />}
                    <AvatarFallback className="text-[11px] font-bold" style={{ background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }}>
                      {initials(profile?.first_name, profile?.last_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-[140px]">
                    <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                      {profile?.last_name} {profile?.first_name}
                    </p>
                    <p className="text-[10.5px] font-semibold font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {(r.student as any)?.student_id_number}
                    </p>
                  </div>

                  <div className="hidden sm:flex flex-col min-w-[160px]">
                    <span className="text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                      {exam?.title ?? exam?.subject?.name_tg ?? "—"}
                    </span>
                    <span className="text-[10.5px] font-semibold flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {exam?.group?.name}
                      <span>·</span>
                      <span style={{ color: "hsl(var(--primary))" }}>{SESSION_LABEL[exam?.session] ?? exam?.session}</span>
                    </span>
                  </div>

                  <div className="hidden md:block text-[12px] font-semibold tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>
                    {r.created_at ? format(new Date(r.created_at), "dd.MM.yyyy") : "—"}
                  </div>

                  <div className="hidden lg:flex items-baseline gap-1 min-w-[50px] justify-end">
                    <span className="text-[14px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>
                      {r.score ?? "—"}
                    </span>
                    {exam?.max_score && r.score != null && (
                      <span className="text-[10.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                        /{exam.max_score}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 ml-auto">
                    <Badge
                      className="font-semibold rounded-lg text-[10px] border-0"
                      style={r.passed
                        ? { background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }
                        : { background: "hsl(0 78% 52% / 0.12)", color: "hsl(0 72% 44%)" }}
                    >
                      {r.passed ? "Гузашт" : "Нагузашт"}
                    </Badge>
                    {canManage && (
                      <Button
                        variant="ghost" size="sm"
                        onClick={() => openEdit(r)}
                        className="h-8 w-8 p-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                        style={{ color: "hsl(var(--muted-foreground))" }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Entry Dialog */}
      <Dialog open={dialogOpen} onOpenChange={(v) => !v && closeDialog()}>
        <DialogContent className="max-w-md rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(var(--primary)/0.12)" }}>
                <Target className="h-5 w-5" style={{ color: "hsl(var(--primary))" }} />
              </div>
              <DialogTitle className="text-[15px] font-bold">{editRow ? "Таҳрири натиҷа" : "Сабти бал"}</DialogTitle>
            </div>
          </DialogHeader>

          <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
            {!editRow && (
              <>
                <div className="space-y-1.5">
                  <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                    Имтиҳон <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                  </Label>
                  <Select value={form.exam_id} onValueChange={(v) => setForm((p) => ({ ...p, exam_id: v, student_id: "" }))}>
                    <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Имтиҳонро интихоб кунед…" /></SelectTrigger>
                    <SelectContent className="max-h-[260px]">
                      {(exams as any[]).map((e) => (
                        <SelectItem key={e.id} value={e.id}>
                          {e.title ?? (e.subject as any)?.name_tg ?? "—"} — {(e.group as any)?.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                    Донишҷӯ <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                  </Label>
                  <Select
                    value={form.student_id}
                    onValueChange={(v) => setForm((p) => ({ ...p, student_id: v }))}
                    disabled={!form.exam_id}
                  >
                    <SelectTrigger className="h-10 rounded-xl text-[13px]">
                      <SelectValue placeholder={form.exam_id ? "Интихоб кунед…" : "Аввал имтиҳон интихоб кунед"} />
                    </SelectTrigger>
                    <SelectContent>
                      {(groupStudents as any[]).map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {(s.profile as any)?.last_name} {(s.profile as any)?.first_name} ({s.student_id_number})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            <div className="grid grid-cols-2 gap-3 items-end">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Бал {selectedExam?.max_score ? `(max: ${selectedExam.max_score})` : ""}
                </Label>
                <Input
                  type="number"
                  value={form.score}
                  onChange={(e) => setForm((p) => ({ ...p, score: e.target.value }))}
                  className="h-10 rounded-xl text-[13px] font-bold"
                  placeholder="0"
                  min={0}
                  max={selectedExam?.max_score ?? 100}
                />
              </div>
              <div className="h-10 flex items-center gap-2.5 px-3 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
                <Switch
                  checked={form.passed}
                  onCheckedChange={(v) => setForm((p) => ({ ...p, passed: v }))}
                />
                <Label className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{form.passed ? "Гузашт" : "Нагузашт"}</Label>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Изоҳ (ихтиёрӣ)</Label>
              <Textarea
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                className="rounded-xl text-[13px]"
                rows={2}
                placeholder="Шарҳи иловагӣ…"
              />
            </div>

            <div className="flex gap-3 p-3.5 rounded-xl" style={{ background: "hsl(38 92% 50% / 0.08)", border: "1px solid hsl(38 92% 50% / 0.2)" }}>
              <Info className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: "hsl(38 84% 38%)" }} />
              <p className="text-[11.5px] leading-relaxed font-medium" style={{ color: "hsl(38 84% 30%)" }}>
                Диққат! Натиҷаҳо баъди сабт фавран дар протоколи донишҷӯ ва гурӯҳ пайдо мешаванд.
              </p>
            </div>
          </div>

          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={closeDialog} className="rounded-xl text-[13px]">
              Бекор
            </Button>
            <Button
              disabled={(!editRow && (!form.exam_id || !form.student_id)) || upsert.isPending}
              onClick={() => upsert.mutate()}
              className="flex-1 rounded-xl text-[13px] gap-1.5"
            >
              {upsert.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              {editRow ? "Навсозӣ" : "Сабт кардан"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
