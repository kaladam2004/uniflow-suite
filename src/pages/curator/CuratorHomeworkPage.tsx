// Curator Homework — list + create with file uploads (Word/Excel/PPT/images) + YouTube link
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BookOpen, Plus, Clock, FileUp, X, Youtube, FileText, GraduationCap, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { startOfDay, startOfWeek, startOfMonth, formatISO } from "date-fns";
import { useCuratorGroup } from "./useCuratorGroup";
import { useCurrentSemester, useCuratorSubjects } from "./curatorData";

type Period = "day" | "week" | "month" | "all";

const ACCEPT = ".doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg";

function isYoutubeUrl(u: string) {
  return /(?:youtube\.com|youtu\.be)/i.test(u);
}

function defaultDueDate() {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return d.toISOString().slice(0, 10);
}

function isExpired(dueDate: string | null | undefined) {
  if (!dueDate) return false;
  return dueDate.slice(0, 10) < new Date().toISOString().slice(0, 10);
}

export default function CuratorHomeworkPage() {
  const { user } = useAuth();
  const { groupId, group, loading } = useCuratorGroup();
  const qc = useQueryClient();
  const [period, setPeriod] = useState<Period>("month");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ subject_id: "", title: "", description: "", due_date: "", max_score: "100", youtube_url: "" });
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const { data: semester } = useCurrentSemester("curator-hw-active-semester");
  const { data: subjects = [] } = useCuratorSubjects(groupId, semester?.id);

  const since = useMemo(() => {
    const now = new Date();
    if (period === "day") return formatISO(startOfDay(now));
    if (period === "week") return formatISO(startOfWeek(now, { weekStartsOn: 1 }));
    if (period === "month") return formatISO(startOfMonth(now));
    return null;
  }, [period]);

  const { data: homeworks = [], isLoading } = useQuery({
    queryKey: ["curator-hw", groupId, since, subjectFilter],
    enabled: !!groupId,
    queryFn: async () => {
      // homework_assignments.teacher_id has no declared FK to profiles, so it
      // can't be embedded in the select — resolved as a separate query below
      // instead (two-step join pattern used across the app).
      let q = supabase
        .from("homework_assignments")
        .select("*, subject:subjects(name_tg)")
        .eq("group_id", groupId!)
        .order("due_date", { ascending: false });
      if (since) q = q.gte("created_at", since);
      if (subjectFilter !== "all") q = q.eq("subject_id", subjectFilter);
      const { data, error } = await q;
      if (error) throw error;
      const rows: any[] = data ?? [];

      const teacherIds = [...new Set(rows.map((r) => r.teacher_id).filter(Boolean))];
      const teacherMap = new Map<string, { first_name: string | null; last_name: string | null }>();
      if (teacherIds.length > 0) {
        const { data: profs } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", teacherIds);
        (profs ?? []).forEach((p) => teacherMap.set(p.user_id, { first_name: p.first_name, last_name: p.last_name }));
      }

      return rows.map((r) => ({ ...r, teacher: teacherMap.get(r.teacher_id) ?? null }));
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      if (!form.subject_id || !form.title || !form.due_date) throw new Error("Сарлавҳа, фан ва мӯҳлат ҳатмист");
      if (new Date(form.due_date) < new Date(new Date().toDateString())) throw new Error("Мӯҳлат наметавонад дар гузашта бошад");
      let fileUrl = form.youtube_url || null;
      if (file) {
        setUploading(true);
        const path = `${groupId}/${Date.now()}-${file.name}`;
        const { error: upErr } = await supabase.storage.from("homework-files").upload(path, file);
        if (upErr) throw upErr;
        const { data: signed } = await supabase.storage.from("homework-files").createSignedUrl(path, 60 * 60 * 24 * 365);
        fileUrl = signed?.signedUrl ?? path;
      }
      const { error } = await supabase.from("homework_assignments").insert({
        teacher_id: user!.id,
        subject_id: form.subject_id,
        group_id: groupId!,
        semester_id: semester!.id,
        title: form.title,
        description: form.description || null,
        due_date: form.due_date,
        max_score: Number(form.max_score) || 100,
        file_url: fileUrl,
        status: "published" as any,
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["curator-hw"] });
      setOpen(false);
      setForm({ subject_id: "", title: "", description: "", due_date: "", max_score: "100", youtube_url: "" });
      setFile(null);
      setUploading(false);
      toast.success("Вазифа нашр шуд");
    },
    onError: (e: any) => { setUploading(false); toast.error(e.message); },
  });

  const stats = useMemo(() => {
    const expired = homeworks.filter((hw: any) => isExpired(hw.due_date)).length;
    const withMaterials = homeworks.filter((hw: any) => !!hw.file_url).length;
    const subjectsCovered = new Set(homeworks.map((hw: any) => hw.subject_id)).size;
    return { total: homeworks.length, expired, withMaterials, subjectsCovered };
  }, [homeworks]);

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center gap-3">
        <div className="h-8 w-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "hsl(258 76% 50%)", borderTopColor: "transparent" }} />
        <p className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</p>
      </div>
    );
  }

  if (!groupId) {
    return (
      <div className="max-w-md mx-auto py-32 text-center space-y-5">
        <div className="h-16 w-16 rounded-3xl flex items-center justify-center mx-auto" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
          <ShieldCheck className="h-8 w-8" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-[18px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Гурӯҳ таъин нашудааст</h2>
          <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ба шумо ҳамчун куратор ягон гурӯҳ вобаста карда нашудааст.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Вазифаҳои хонагӣ</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Идоракунии супоришҳои гурӯҳи {group?.name}</p>
        </div>
        <Button size="sm" onClick={() => { setForm((p) => ({ ...p, due_date: p.due_date || defaultDueDate() })); setOpen(true); }} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
          <Plus className="h-3.5 w-3.5" />Вазифаи нав
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: BookOpen, label: "Ҳамагӣ вазифа", value: stats.total, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
          { icon: Clock, label: "Мӯҳлат гузашта", value: stats.expired, color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.1)" },
          { icon: FileUp, label: "Бо замима", value: stats.withMaterials, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
          { icon: GraduationCap, label: "Шумораи фанҳо", value: stats.subjectsCovered, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{isLoading ? "—" : s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
        <Tabs value={period} onValueChange={(v) => setPeriod(v as Period)}>
          <TabsList className="rounded-xl">
            <TabsTrigger value="day" className="rounded-lg">Имрӯз</TabsTrigger>
            <TabsTrigger value="week" className="rounded-lg">Ҳафта</TabsTrigger>
            <TabsTrigger value="month" className="rounded-lg">Моҳ</TabsTrigger>
            <TabsTrigger value="all" className="rounded-lg">Ҳама</TabsTrigger>
          </TabsList>
        </Tabs>
        <Select value={subjectFilter} onValueChange={setSubjectFilter}>
          <SelectTrigger className="w-full sm:w-64 h-9 rounded-xl text-[12.5px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Ҳамаи фанҳо</SelectItem>
            {subjects.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* List */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-4 py-3.5 flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            <h3 className="text-[13.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Рӯйхати вазифаҳо</h3>
          </div>
          <span className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{homeworks.length} вазифа</span>
        </div>

        {isLoading ? (
          <div className="p-4 space-y-2.5">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
          </div>
        ) : homeworks.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <BookOpen className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Вазифа нест</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {homeworks.map((hw: any) => {
              const expired = isExpired(hw.due_date);
              const isYT = hw.file_url && isYoutubeUrl(hw.file_url);
              return (
                <div
                  key={hw.id}
                  className="flex items-start gap-3.5 px-4 py-3.5 transition-colors"
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                >
                  <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5" style={{ background: expired ? "hsl(0 78% 52% / 0.1)" : "hsl(258 83% 58% / 0.12)" }}>
                    <BookOpen className="h-4 w-4" style={{ color: expired ? "hsl(0 72% 44%)" : "hsl(258 76% 50%)" }} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-[13.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{hw.title}</p>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>{hw.subject?.name_tg}</span>
                      {expired && <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg" style={{ background: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" }}>Мӯҳлат гузашт</span>}
                    </div>
                    {hw.description && <p className="text-[12px] mt-1 line-clamp-2" style={{ color: "hsl(var(--muted-foreground))" }}>{hw.description}</p>}
                    <div className="flex items-center gap-4 mt-2 text-[11px] font-medium flex-wrap" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{new Date(hw.due_date).toLocaleDateString("ru-RU")}</span>
                      <span>Бал: {hw.max_score}</span>
                      <span>{hw.teacher?.last_name ?? "—"} {hw.teacher?.first_name?.[0] ? `${hw.teacher.first_name[0]}.` : ""}</span>
                    </div>
                    {hw.file_url && (
                      <a
                        href={hw.file_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 mt-2 text-[11.5px] font-semibold hover:underline"
                        style={{ color: "hsl(258 76% 50%)" }}
                      >
                        {isYT ? <Youtube className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
                        {isYT ? "Видеои YouTube" : "Файл"}
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-[520px] rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                <Plus className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />
              </div>
              <DialogTitle className="text-[15px] font-bold">Вазифаи нав</DialogTitle>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Сарлавҳа *</Label>
              <Input className="h-10 rounded-xl text-[13px]" value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} maxLength={200} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Тавсиф</Label>
              <Textarea className="rounded-xl text-[13px]" rows={3} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} maxLength={2000} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Фан *</Label>
                <Select value={form.subject_id} onValueChange={(v) => setForm((p) => ({ ...p, subject_id: v }))}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Интихоб..." /></SelectTrigger>
                  <SelectContent>{subjects.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Мӯҳлат *</Label>
                <Input type="date" min={new Date().toISOString().slice(0, 10)} className="h-10 rounded-xl text-[13px]" value={form.due_date} onChange={(e) => setForm((p) => ({ ...p, due_date: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Файл (Word/Excel/PowerPoint/PNG/JPG)</Label>
              <div className="flex items-center gap-2">
                <Input type="file" accept={ACCEPT} className="rounded-xl text-[13px]" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                {file && <Button size="icon" variant="ghost" className="h-9 w-9 rounded-lg flex-shrink-0" onClick={() => setFile(null)}><X className="h-3.5 w-3.5" /></Button>}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                <Youtube className="h-3 w-3" />Линки YouTube (ҷои файл)
              </Label>
              <Input
                type="url"
                className="h-10 rounded-xl text-[13px]"
                placeholder="https://youtube.com/watch?v=..."
                value={form.youtube_url}
                onChange={(e) => setForm((p) => ({ ...p, youtube_url: e.target.value }))}
              />
              {form.youtube_url && !isYoutubeUrl(form.youtube_url) && (
                <p className="text-[11px]" style={{ color: "hsl(0 72% 44%)" }}>Танҳо линкҳои YouTube қабул мешаванд</p>
              )}
            </div>
          </div>
          <DialogFooter className="gap-2 px-6 pb-6">
            <Button variant="outline" className="rounded-xl" onClick={() => setOpen(false)}>Бекор</Button>
            <Button
              className="rounded-xl"
              onClick={() => create.mutate()}
              disabled={create.isPending || uploading || !form.title || !form.subject_id || !form.due_date || (!!form.youtube_url && !isYoutubeUrl(form.youtube_url))}
            >
              {(create.isPending || uploading) ? "Боркунӣ..." : <><FileUp className="h-4 w-4 mr-1.5" />Нашр</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
