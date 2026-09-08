import { useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  BookOpen, Clock, CheckCircle, Send, FileUp, FileText, Youtube, Download,
  ClipboardList, Info, Loader2, Target, TrendingUp, AlarmClock, Layers,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const STATUS_META: Record<string, { label: string; badge: string }> = {
  not_submitted: { label: "Ирсол нашуд", badge: "nx-badge-indigo" },
  submitted: { label: "Ирсол шуд", badge: "nx-badge-indigo" },
  graded: { label: "Баҳогузорӣ шуд", badge: "nx-badge-emerald" },
  late: { label: "Дер", badge: "nx-badge-rose" },
  rejected: { label: "Рад шуд", badge: "nx-badge-rose" },
};

const ACCEPT = ".doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.pdf";
const isYoutubeUrl = (u: string) => /(?:youtube\.com|youtu\.be)/i.test(u);

export default function StudentHomeworkPage() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const [tab, setTab] = useState<"active" | "history">("active");
  const [submitSheet, setSubmitSheet] = useState<any>(null);
  const [submitForm, setSubmitForm] = useState({ file_url: "", text_answer: "" });
  const [submitFile, setSubmitFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const { data: myStudent } = useQuery({
    queryKey: ["shw-student", user?.id],
    enabled: !!user?.id,
    queryFn: async () =>
      (await supabase.from("students").select("id, group_id, group:groups(name)").eq("user_id", user!.id).maybeSingle()).data,
  });

  // homework_assignments has no "current semester only" guarantee — old semesters'
  // rows are never deleted, so without a semester_id filter this would merge stale
  // past-semester homework into the "active" list.
  const { data: currentSemester } = useQuery({
    queryKey: ["shw-semester"],
    queryFn: async () => (await supabase.from("semesters").select("id").eq("is_current", true).maybeSingle()).data,
  });
  const semesterId = currentSemester?.id;

  const { data: homeworks = [], isLoading } = useQuery({
    queryKey: ["shw-homeworks", myStudent?.group_id, semesterId],
    enabled: !!myStudent?.group_id && !!semesterId,
    queryFn: async () => {
      const { data } = await supabase
        .from("homework_assignments")
        .select("*, subject:subjects(name_tg)")
        .eq("group_id", myStudent!.group_id)
        .eq("semester_id", semesterId!)
        .eq("status", "published")
        .order("due_date", { ascending: false });
      return data ?? [];
    },
  });

  const { data: submissions = [] } = useQuery({
    queryKey: ["shw-submissions", myStudent?.id],
    enabled: !!myStudent?.id,
    queryFn: async () => {
      const { data } = await supabase
        .from("homework_submissions")
        .select("*, homework_assignments(title, due_date, max_score, subject:subjects(name_tg))")
        .eq("student_id", myStudent!.id);
      return data ?? [];
    },
  });

  const activeHomeworks = useMemo(
    () => (homeworks as any[]).filter((hw) => {
      const sub = (submissions as any[]).find((s) => s.homework_id === hw.id);
      return !sub || sub.status === "not_submitted";
    }),
    [homeworks, submissions],
  );

  // Days-to-deadline urgency, matching the pattern used on the dashboard's homework widget.
  const dueUrgency = (dueDate: string | null) => {
    if (!dueDate) return { badge: "nx-badge-indigo", color: "hsl(var(--nx-indigo))", label: "Мӯҳлат нест", days: Infinity };
    const days = Math.ceil((new Date(dueDate).getTime() - Date.now()) / 86400000);
    if (days <= 0) return { badge: "nx-badge-rose", color: "hsl(var(--nx-rose))", label: "Гузашт", days };
    if (days <= 2) return { badge: "nx-badge-amber", color: "hsl(var(--nx-amber))", label: days === 0 ? "Имрӯз" : `${days} рӯз монд`, days };
    return { badge: "nx-badge-indigo", color: "hsl(var(--nx-indigo))", label: `${days} рӯз монд`, days };
  };

  const groupedActive = useMemo(() => {
    const map = new Map<string, any[]>();
    (activeHomeworks as any[]).forEach((hw) => {
      const key = hw.subject?.name_tg || "Дигар фанҳо";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(hw);
    });
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([subject, items]) => ({
        subject,
        items: items.sort((a, b) => (a.due_date || "").localeCompare(b.due_date || "")),
      }));
  }, [activeHomeworks]);

  const gradedSubmissions = useMemo(
    () => (submissions as any[]).filter((s) => s.status === "graded" && s.score != null && s.homework_assignments?.max_score),
    [submissions],
  );
  const avgScorePct = gradedSubmissions.length
    ? Math.round(
        gradedSubmissions.reduce((sum, s) => sum + (s.score / s.homework_assignments.max_score) * 100, 0) /
          gradedSubmissions.length,
      )
    : null;
  const dueSoonCount = (activeHomeworks as any[]).filter((hw) => hw.due_date && dueUrgency(hw.due_date).days <= 2).length;

  const historyGrouped = useMemo(() => {
    const map = new Map<string, any[]>();
    (submissions as any[]).forEach((s) => {
      const key = s.homework_assignments?.subject?.name_tg || "Дигар фанҳо";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(s);
    });
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([subject, items]) => ({
        subject,
        items: items.sort((a, b) => (b.submitted_at || "").localeCompare(a.submitted_at || "")),
      }));
  }, [submissions]);

  const submitHw = useMutation({
    mutationFn: async (assignmentId: string) => {
      if (!submitFile && !submitForm.file_url && !submitForm.text_answer) {
        throw new Error("Файл бор кунед ё ҷавоби хаттӣ нависед");
      }
      setUploading(true);
      let finalFileUrl = submitForm.file_url;
      if (submitFile) {
        const path = `submissions/${myStudent!.id}/${assignmentId}/${Date.now()}-${submitFile.name}`;
        const { error: upErr } = await supabase.storage.from("homework-files").upload(path, submitFile);
        if (upErr) throw upErr;
        const { data: signed } = await supabase.storage.from("homework-files").createSignedUrl(path, 60 * 60 * 24 * 365);
        finalFileUrl = signed?.signedUrl ?? path;
      }
      const isLate = submitSheet?.due_date && new Date().toISOString() > new Date(submitSheet.due_date).toISOString();
      const { error } = await supabase.from("homework_submissions").upsert({
        homework_id: assignmentId,
        student_id: myStudent!.id,
        file_url: finalFileUrl || null,
        text_answer: submitForm.text_answer || null,
        status: (isLate ? "late" : "submitted") as any,
        submitted_at: new Date().toISOString(),
      } as any, { onConflict: "homework_id,student_id" });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["shw-submissions"] });
      setSubmitSheet(null);
      setSubmitForm({ file_url: "", text_answer: "" });
      setSubmitFile(null);
      setUploading(false);
      toast.success("Вазифа ирсол шуд");
    },
    onError: (e: any) => {
      setUploading(false);
      toast.error(e.message);
    },
  });

  return (
    <div className="space-y-5 max-w-6xl">
      {/* Header */}
      <div className="flex items-center gap-3 nx-fade-up">
        <div className="w-11 h-11 rounded-2xl nx-accent-violet flex items-center justify-center">
          <BookOpen className="h-5 w-5" />
        </div>
        <div>
          <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Вазифаҳои хонагӣ</p>
          <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            {(myStudent as any)?.group?.name ? `Гурӯҳи ${(myStudent as any).group.name}` : "…"}
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="nx-card nx-stat p-5 nx-fade-up">
          <div className="nx-stat-icon nx-accent-indigo mb-2"><ClipboardList className="h-4 w-4" /></div>
          <div className="nx-stat-value mb-1">{activeHomeworks.length}</div>
          <div className="nx-stat-label">Вазифаҳои ҷорӣ</div>
        </div>
        <div className="nx-card nx-stat p-5 nx-fade-up" style={{ animationDelay: "60ms" }}>
          <div className="nx-stat-icon nx-accent-emerald mb-2"><CheckCircle className="h-4 w-4" /></div>
          <div className="nx-stat-value mb-1">{submissions.length}</div>
          <div className="nx-stat-label">Ирсолшуда (умумӣ)</div>
        </div>
        <div className="nx-card nx-stat p-5 nx-fade-up" style={{ animationDelay: "120ms" }}>
          <div className="nx-stat-icon nx-accent-cyan mb-2"><TrendingUp className="h-4 w-4" /></div>
          <div className="nx-stat-value mb-1">{avgScorePct != null ? `${avgScorePct}%` : "—"}</div>
          <div className="nx-stat-label">Натиҷаи миёна</div>
        </div>
        <div className="nx-card nx-stat p-5 nx-fade-up" style={{ animationDelay: "180ms" }}>
          <div className={cn("nx-stat-icon mb-2", dueSoonCount > 0 ? "nx-accent-rose" : "nx-accent-amber")}><AlarmClock className="h-4 w-4" /></div>
          <div className="nx-stat-value mb-1">{dueSoonCount}</div>
          <div className="nx-stat-label">Мӯҳлаташ наздик</div>
        </div>
      </div>

      {/* Tabs */}
      <div
        className="flex gap-1 p-1 rounded-xl nx-fade-up w-fit"
        style={{ background: "hsl(var(--nx-overlay) / 0.6)", border: "1px solid hsl(var(--nx-line))" }}
      >
        {([["active", "Вазифаҳои ҷорӣ"], ["history", "Таърихи ирсолот"]] as const).map(([v, label]) => (
          <button
            key={v}
            onClick={() => setTab(v)}
            className={cn(
              "px-4 py-2 rounded-lg text-[12px] font-bold transition-all duration-200",
              tab === v ? "text-white" : "text-[hsl(var(--nx-t3))] hover:text-[hsl(var(--nx-t2))]"
            )}
            style={tab === v ? { background: "var(--gradient-primary)", boxShadow: "0 2px 10px hsl(262 83% 58% / 0.3)" } : {}}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "active" ? (
        isLoading ? (
          <div className="grid sm:grid-cols-2 gap-4">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="nx-card h-52 animate-pulse" style={{ background: "hsl(var(--nx-overlay) / 0.5)" }} />
            ))}
          </div>
        ) : !myStudent ? (
          <div className="nx-card p-14 flex flex-col items-center justify-center gap-3 nx-fade-up">
            <Info className="h-10 w-10 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
            <p className="text-sm font-semibold text-center max-w-sm" style={{ color: "hsl(var(--nx-t2))" }}>
              Профили донишҷӯ ёфт нашуд. Лутфан ба шуъбаи таълим муроҷиат намоед.
            </p>
          </div>
        ) : activeHomeworks.length === 0 ? (
          <div className="nx-card p-14 flex flex-col items-center justify-center gap-3 nx-fade-up">
            <CheckCircle className="h-10 w-10" style={{ color: "hsl(var(--nx-emerald))" }} />
            <p className="text-sm font-semibold" style={{ color: "hsl(var(--nx-t2))" }}>Ҳамаи вазифаҳо иҷро шуданд</p>
            <p className="text-[12px] text-center max-w-sm" style={{ color: "hsl(var(--nx-t4))" }}>
              Аъло! Айни замон ягон вазифаи фаъол нест.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {groupedActive.map((group, gi) => (
              <div key={group.subject} className="space-y-3 nx-fade-up" style={{ animationDelay: `${gi * 60}ms` }}>
                <div className="flex items-center gap-2 px-1">
                  <Layers className="h-3.5 w-3.5" style={{ color: "hsl(var(--nx-t4))" }} />
                  <p className="text-[11px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--nx-t3))" }}>{group.subject}</p>
                  <span className="nx-badge nx-badge-indigo">{group.items.length}</span>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  {group.items.map((hw: any, i: number) => {
                    const urgency = dueUrgency(hw.due_date);
                    const isYT = hw.file_url && isYoutubeUrl(hw.file_url);
                    return (
                      <div key={hw.id} className="nx-card overflow-hidden flex flex-col nx-fade-up" style={{ animationDelay: `${(gi * group.items.length + i) * 40}ms` }}>
                        <div className="p-5 flex-1">
                          <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
                            <span className={cn("nx-badge flex items-center gap-1", urgency.badge)}>
                              <AlarmClock className="h-2.5 w-2.5" /> {urgency.label}
                            </span>
                          </div>
                          <p className="text-[14px] font-bold leading-tight mb-1.5" style={{ color: "hsl(var(--nx-t1))" }}>{hw.title}</p>
                          {hw.description && (
                            <p className="text-[12px] leading-relaxed line-clamp-3" style={{ color: "hsl(var(--nx-t3))" }}>{hw.description}</p>
                          )}
                          <div className="grid grid-cols-2 gap-2 mt-4">
                            <div className="p-2.5 rounded-xl" style={{ background: "hsl(var(--nx-overlay) / 0.5)", border: "1px solid hsl(var(--nx-line))" }}>
                              <p className="text-[9px] font-black uppercase tracking-widest mb-1 flex items-center gap-1" style={{ color: "hsl(var(--nx-t4))" }}>
                                <Clock className="h-3 w-3" /> Мӯҳлат
                              </p>
                              <p className="text-[11px] font-bold" style={{ color: "hsl(var(--nx-t1))" }}>
                                {new Date(hw.due_date).toLocaleDateString("tg-TJ", { day: "2-digit", month: "2-digit", year: "numeric" })}
                              </p>
                            </div>
                            <div className="p-2.5 rounded-xl" style={{ background: "hsl(var(--nx-indigo) / 0.08)", border: "1px solid hsl(var(--nx-indigo) / 0.15)" }}>
                              <p className="text-[9px] font-black uppercase tracking-widest mb-1 flex items-center gap-1" style={{ color: "hsl(var(--nx-indigo))" }}>
                                <Target className="h-3 w-3" /> Холи ниҳоӣ
                              </p>
                              <p className="text-[11px] font-bold" style={{ color: "hsl(var(--nx-indigo))" }}>{hw.max_score} балл</p>
                            </div>
                          </div>
                        </div>
                        <div
                          className="px-5 py-3.5 flex items-center justify-between gap-3"
                          style={{ borderTop: "1px solid hsl(var(--nx-line))", background: "hsl(var(--nx-overlay) / 0.3)" }}
                        >
                          {hw.file_url ? (
                            <Button variant="outline" size="sm" asChild className="h-9 rounded-lg text-[12px]">
                              <a href={hw.file_url} target="_blank" rel="noreferrer">
                                {isYT ? <Youtube className="h-3.5 w-3.5 mr-1.5" /> : <Download className="h-3.5 w-3.5 mr-1.5" />}
                                {isYT ? "Видео" : "Мавод"}
                              </a>
                            </Button>
                          ) : <div />}
                          <Button
                            onClick={() => { setSubmitSheet(hw); setSubmitForm({ file_url: "", text_answer: "" }); setSubmitFile(null); }}
                            size="sm"
                            className="h-9 px-4 rounded-lg text-[12px] gap-1.5"
                          >
                            <Send className="h-3.5 w-3.5" /> Супоридан
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )
      ) : submissions.length === 0 ? (
        <div className="nx-card p-14 flex flex-col items-center justify-center gap-3 nx-fade-up">
          <Clock className="h-10 w-10 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
          <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--nx-t3))" }}>Шумо ҳанӯз ягон вазифаро ирсол накардаед</p>
        </div>
      ) : (
        <div className="space-y-6">
          {historyGrouped.map((group, gi) => {
            const groupGraded = group.items.filter((s: any) => s.status === "graded" && s.score != null && s.homework_assignments?.max_score);
            const groupAvg = groupGraded.length
              ? Math.round(groupGraded.reduce((sum: number, s: any) => sum + (s.score / s.homework_assignments.max_score) * 100, 0) / groupGraded.length)
              : null;
            return (
              <div key={group.subject} className="nx-card overflow-hidden nx-fade-up" style={{ animationDelay: `${gi * 60}ms` }}>
                <div
                  className="px-5 py-3.5 flex items-center justify-between gap-3 flex-wrap"
                  style={{ borderBottom: "1px solid hsl(var(--nx-line))", background: "hsl(var(--nx-overlay) / 0.4)" }}
                >
                  <div className="flex items-center gap-2">
                    <Layers className="h-3.5 w-3.5" style={{ color: "hsl(var(--nx-t4))" }} />
                    <p className="text-[13px] font-bold" style={{ color: "hsl(var(--nx-t1))" }}>{group.subject}</p>
                    <span className="nx-badge nx-badge-indigo">{group.items.length}</span>
                  </div>
                  {groupAvg != null && (
                    <span className="text-[11px] font-bold" style={{ color: "hsl(var(--nx-t3))" }}>Миёна: {groupAvg}%</span>
                  )}
                </div>
                <div className="divide-y" style={{ borderColor: "hsl(var(--nx-line))" }}>
                  {group.items.map((sub: any) => {
                    const meta = STATUS_META[sub.status] ?? STATUS_META.not_submitted;
                    const maxScore = sub.homework_assignments?.max_score;
                    const scorePct = sub.score != null && maxScore ? Math.min(100, Math.round((sub.score / maxScore) * 100)) : null;
                    return (
                      <div key={sub.id} className="p-4 flex items-center gap-4" style={{ borderLeft: `3px solid ${meta.badge === "nx-badge-emerald" ? "hsl(var(--nx-emerald))" : meta.badge === "nx-badge-rose" ? "hsl(var(--nx-rose))" : "hsl(var(--nx-indigo))"}` }}>
                        <div className="min-w-0 flex-1">
                          <p className="text-[12px] font-bold truncate" style={{ color: "hsl(var(--nx-t1))" }}>{sub.homework_assignments?.title}</p>
                          <p className="text-[10px] mt-0.5" style={{ color: "hsl(var(--nx-t4))" }}>
                            {sub.submitted_at ? new Date(sub.submitted_at).toLocaleDateString("tg-TJ", { day: "2-digit", month: "2-digit", year: "numeric" }) : ""}
                          </p>
                          {sub.feedback && (
                            <p className="text-[11px] italic mt-1.5 leading-relaxed" style={{ color: "hsl(var(--nx-t3))" }}>«{sub.feedback}»</p>
                          )}
                          {scorePct != null && (
                            <div className="nx-progress-track mt-2 max-w-[160px]">
                              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${scorePct}%`, background: scorePct >= 70 ? "var(--nx-grad-emerald)" : scorePct >= 50 ? "var(--nx-grad-amber)" : "var(--nx-grad-rose)" }} />
                            </div>
                          )}
                        </div>
                        <div className="text-right flex-shrink-0">
                          {sub.score !== null && (
                            <p className="text-[13px] font-bold" style={{ color: "hsl(var(--nx-indigo))" }}>
                              {sub.score}<span className="text-[10px]" style={{ color: "hsl(var(--nx-t4))" }}>/{maxScore}</span>
                            </p>
                          )}
                          <span className={cn("nx-badge", meta.badge)}>{meta.label}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Submit sheet */}
      <Sheet open={!!submitSheet} onOpenChange={() => setSubmitSheet(null)}>
        <SheetContent className="sm:max-w-xl w-full p-0 overflow-hidden">
          <SheetHeader className="p-6" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3 mb-4">
              <div className="h-11 w-11 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "hsl(var(--primary)/0.1)" }}>
                <Send className="h-5 w-5" style={{ color: "hsl(var(--primary))" }} />
              </div>
              <div>
                <SheetTitle className="text-[16px] font-bold">Супоридани вазифа</SheetTitle>
                <SheetDescription className="text-[12px]">{submitSheet?.subject?.name_tg}</SheetDescription>
              </div>
            </div>
            <div className="p-3.5 rounded-xl" style={{ background: "hsl(var(--muted)/0.4)", border: "1px solid hsl(var(--border))" }}>
              <p className="text-[13px] font-semibold leading-relaxed" style={{ color: "hsl(var(--foreground))" }}>{submitSheet?.title}</p>
              <div className="flex items-center gap-3 mt-2.5">
                <span className="flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>
                  <Clock className="h-3 w-3" /> {submitSheet?.due_date ? new Date(submitSheet.due_date).toLocaleDateString() : ""}
                </span>
                <span className="flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wide" style={{ color: "hsl(var(--primary))" }}>
                  <CheckCircle className="h-3 w-3" /> Макс: {submitSheet?.max_score} б
                </span>
              </div>
            </div>
          </SheetHeader>

          <div className="p-6 space-y-6 overflow-y-auto max-h-[calc(100vh-320px)]">
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5 text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                <FileUp className="h-3.5 w-3.5" /> Боргузории файл
              </Label>
              <div
                className="relative rounded-2xl p-6 flex flex-col items-center justify-center text-center gap-3 transition-colors"
                style={submitFile
                  ? { border: "2px dashed hsl(160 68% 30% / 0.4)", background: "hsl(160 70% 36% / 0.06)" }
                  : { border: "2px dashed hsl(var(--border))", background: "hsl(var(--muted)/0.2)" }}
              >
                <input type="file" accept={ACCEPT} onChange={(e) => setSubmitFile(e.target.files?.[0] ?? null)} className="absolute inset-0 opacity-0 cursor-pointer z-10" />
                <div className="h-12 w-12 rounded-full flex items-center justify-center"
                  style={submitFile ? { background: "hsl(160 70% 36% / 0.15)", color: "hsl(160 68% 30%)" } : { background: "hsl(var(--primary)/0.1)", color: "hsl(var(--primary))" }}>
                  {submitFile ? <CheckCircle className="h-6 w-6" /> : <FileUp className="h-6 w-6" />}
                </div>
                {submitFile ? (
                  <div className="z-20">
                    <p className="text-[13px] font-bold line-clamp-1" style={{ color: "hsl(var(--foreground))" }}>{submitFile.name}</p>
                    <p className="text-[10.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{(submitFile.size / 1024 / 1024).toFixed(2)} MB</p>
                    <Button variant="ghost" size="sm" onClick={() => setSubmitFile(null)} className="mt-2 h-7 text-[11px] font-semibold" style={{ color: "hsl(0 72% 51%)" }}>
                      Тоза кардан
                    </Button>
                  </div>
                ) : (
                  <div>
                    <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Файлро кашола кунед ё интихоб намоед</p>
                    <p className="text-[11.5px] mt-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>Word, PDF, Excel ё Тасвирҳо (макс. 10MB)</p>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-1.5 text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                <Send className="h-3.5 w-3.5" /> Линки мавод (Google Drive/Dropbox/...)
              </Label>
              <Input
                value={submitForm.file_url}
                onChange={(e) => setSubmitForm((p) => ({ ...p, file_url: e.target.value }))}
                placeholder="https://…"
                className="h-11 rounded-xl text-[13px]"
              />
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-1.5 text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                <FileText className="h-3.5 w-3.5" /> Ҷавоби хаттӣ / Шарҳ
              </Label>
              <Textarea
                value={submitForm.text_answer}
                onChange={(e) => setSubmitForm((p) => ({ ...p, text_answer: e.target.value }))}
                rows={6}
                placeholder="Ҷавоби худро дар ин ҷо нависед..."
                className="rounded-xl text-[13px] resize-none leading-relaxed"
              />
            </div>
          </div>

          <SheetFooter className="p-6 gap-3 flex-row" style={{ borderTop: "1px solid hsl(var(--border))" }}>
            <Button variant="outline" className="flex-1 h-11 rounded-xl text-[13px]" onClick={() => setSubmitSheet(null)}>
              Бекор кардан
            </Button>
            <Button
              className="flex-[1.5] h-11 rounded-xl text-[13px] gap-1.5"
              onClick={() => submitHw.mutate(submitSheet.id)}
              disabled={submitHw.isPending || uploading}
            >
              {submitHw.isPending || uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
              Ирсол кардан
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
