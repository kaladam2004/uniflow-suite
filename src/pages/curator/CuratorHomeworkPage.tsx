// Curator Homework — list + create with file uploads (Word/Excel/PPT/images) + YouTube link
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BookOpen, Plus, Clock, FileUp, X, Youtube, FileText } from "lucide-react";
import { toast } from "sonner";
import { startOfDay, startOfWeek, startOfMonth, formatISO } from "date-fns";
import { useCuratorGroup } from "./useCuratorGroup";
import { useCurrentSemester, useCuratorSubjects } from "./curatorData";

type Period = "day" | "week" | "month" | "all";

const ACCEPT = ".doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg";

function isYoutubeUrl(u: string) {
  return /(?:youtube\.com|youtu\.be)/i.test(u);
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
      let q = supabase
        .from("homework_assignments")
        .select("*, subject:subjects(name_tg), teacher:profiles!homework_assignments_teacher_id_fkey(first_name, last_name)")
        .eq("group_id", groupId!)
        .order("due_date", { ascending: false });
      if (since) q = q.gte("created_at", since);
      if (subjectFilter !== "all") q = q.eq("subject_id", subjectFilter);
      const { data } = await q;
      return data ?? [];
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      if (!form.subject_id || !form.title) throw new Error("Сарлавҳа ва фан ҳатмист");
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
        due_date: form.due_date || new Date().toISOString().slice(0, 10),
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

  if (loading) return <div className="p-8 text-sm text-slate-400 font-bold">Боргузорӣ...</div>;
  if (!groupId) return (
    <div className="py-24 text-center">
      <BookOpen className="h-16 w-16 mx-auto mb-4 text-slate-200" />
      <p className="text-slate-400 font-bold">Гурӯҳ таъин нашудааст.</p>
    </div>
  );

  return (
    <div className="space-y-10 pb-20 animate-in fade-in duration-700">
      {/* Header */}
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-1 w-10 bg-primary rounded-full" />
            <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">Куратор · {group?.name}</span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">
            Вазифаҳои хонагӣ
          </h1>
          <p className="text-slate-400 font-bold text-lg">Идоракунии супоришҳои гурӯҳ</p>
        </div>
        <Button className="rounded-xl font-black h-11 px-5 gap-2 shadow-lg" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" />ВАЗИФАИ НАВ
        </Button>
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
          <SelectTrigger className="w-full sm:w-64 h-10 rounded-xl border-slate-200"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Ҳамаи фанҳо</SelectItem>
            {subjects.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="p-16 text-center text-slate-400 font-bold">Боргузорӣ...</div>
      ) : homeworks.length === 0 ? (
        <PremiumCard className="p-16 text-center border-none shadow-md">
          <BookOpen className="h-12 w-12 mx-auto mb-4 text-slate-200" />
          <p className="text-slate-400 font-bold">Вазифа нест</p>
        </PremiumCard>
      ) : (
        <div className="grid gap-4">
          {homeworks.map((hw: any) => {
            const expired = hw.due_date && new Date(hw.due_date) < new Date();
            const isYT = hw.file_url && isYoutubeUrl(hw.file_url);
            return (
              <PremiumCard key={hw.id} className="p-5 border-none shadow-md hover:shadow-xl transition-all">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap mb-2">
                      <h3 className="font-black text-slate-900">{hw.title}</h3>
                      <Badge className="bg-primary/10 text-primary border-none font-bold rounded-lg text-[10px]">{hw.subject?.name_tg}</Badge>
                      {expired && <Badge className="bg-rose-50 text-rose-700 border border-rose-200 font-bold rounded-lg text-[10px]">Мӯҳлат гузашт</Badge>}
                    </div>
                    {hw.description && <p className="text-xs font-bold text-slate-500 line-clamp-2">{hw.description}</p>}
                    <div className="flex items-center gap-4 mt-3 text-xs font-bold text-slate-400">
                      <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{new Date(hw.due_date).toLocaleDateString("ru-RU")}</span>
                      <span>Бал: {hw.max_score}</span>
                      <span>{hw.teacher?.last_name} {hw.teacher?.first_name?.[0]}.</span>
                    </div>
                    {hw.file_url && (
                      <a href={hw.file_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 mt-3 text-xs font-black text-primary hover:underline">
                        {isYT ? <Youtube className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
                        {isYT ? "Видеои YouTube" : "Файл"}
                      </a>
                    )}
                  </div>
                </div>
              </PremiumCard>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-[520px] rounded-2xl">
          <DialogHeader><DialogTitle className="font-black text-lg">Вазифаи нав</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Сарлавҳа *</Label>
              <Input value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} maxLength={200} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Тавсиф</Label>
              <Textarea rows={3} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} maxLength={2000} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Фан *</Label>
                <Select value={form.subject_id} onValueChange={(v) => setForm((p) => ({ ...p, subject_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Интихоб..." /></SelectTrigger>
                  <SelectContent>{subjects.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Мӯҳлат</Label>
                <Input type="date" value={form.due_date} onChange={(e) => setForm((p) => ({ ...p, due_date: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Файл (Word/Excel/PowerPoint/PNG/JPG)</Label>
              <div className="flex items-center gap-2">
                <Input type="file" accept={ACCEPT} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                {file && <Button size="icon" variant="ghost" onClick={() => setFile(null)}><X className="h-3 w-3" /></Button>}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs flex items-center gap-1"><Youtube className="h-3 w-3" />Линки YouTube (ҷой файл)</Label>
              <Input
                type="url"
                placeholder="https://youtube.com/watch?v=..."
                value={form.youtube_url}
                onChange={(e) => setForm((p) => ({ ...p, youtube_url: e.target.value }))}
              />
              {form.youtube_url && !isYoutubeUrl(form.youtube_url) && (
                <p className="text-[11px] text-destructive">Танҳо линкҳои YouTube қабул мешаванд</p>
              )}
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-xl font-bold" onClick={() => setOpen(false)}>Бекор</Button>
            <Button
              className="rounded-xl font-black"
              onClick={() => create.mutate()}
              disabled={create.isPending || uploading || (!!form.youtube_url && !isYoutubeUrl(form.youtube_url))}
            >
              {(create.isPending || uploading) ? "Боркунӣ..." : <><FileUp className="h-4 w-4 mr-1" />Нашр</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
