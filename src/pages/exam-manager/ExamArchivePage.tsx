import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Archive, Search, X, Calendar, Clock, Building2, FileCheck2, FileX2,
  Download, GanttChartSquare, CalendarClock,
} from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { downloadCsv } from "@/lib/exportCsv";

// Same labels/tones as ExamSessionsPage.tsx, kept verbatim so the archive
// view reads as a filtered sibling of the live sessions registry.
const SESSION_LABELS: Record<string, string> = {
  regular: "Асосӣ",
  retake1: "Такрорӣ-1",
  retake2: "Такрорӣ-2",
  commission: "Комиссия",
};

const SESSION_TONES: Record<string, string> = {
  regular: "violet",
  retake1: "info",
  retake2: "warn",
  commission: "rose",
};

const TONE_STYLES: Record<string, { color: string; bg: string }> = {
  info: { color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
  success: { color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
  warn: { color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
  rose: { color: "hsl(346 72% 42%)", bg: "hsl(346 78% 52% / 0.12)" },
  violet: { color: "hsl(263 76% 52%)", bg: "hsl(263 80% 60% / 0.12)" },
  slate: { color: "hsl(215 20% 45%)", bg: "hsl(215 20% 55% / 0.12)" },
  neutral: { color: "hsl(var(--muted-foreground))", bg: "hsl(var(--muted))" },
};

const tone = (t: string) => TONE_STYLES[t] ?? TONE_STYLES.neutral;

// exam_protocols.status enum: draft/generated/signed/archived — distinct from
// exams.status (which is always 'archived' on this page for every row).
const PROTOCOL_LABELS: Record<string, string> = {
  draft: "Лоиҳа",
  generated: "Тайёршуда",
  signed: "Имзошуда",
  archived: "Бойгонишуда",
};

const PROTOCOL_TONES: Record<string, string> = {
  draft: "neutral",
  generated: "info",
  signed: "success",
  archived: "violet",
};

const NO_PROTOCOL_TONE = "rose";
const NO_PROTOCOL_LABEL = "Бе протокол";

const displayTitle = (e: any) => `${e.subject?.name_tg ?? "—"} — ${e.group?.name ?? "—"}`;

export default function ExamArchivePage() {
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [sessionFilter, setSessionFilter] = useState("all");
  const [semesterFilter, setSemesterFilter] = useState("all");

  const { data: exams = [], isLoading } = useQuery({
    queryKey: ["exam-archive"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exams")
        .select("id, semester_id, subject_id, group_id, examiner_id, classroom_id, exam_date, duration_minutes, session, status, is_published, notes, group:groups(name), subject:subjects(name_tg, code), classroom:classrooms(building, number)")
        .eq("status", "archived")
        .order("exam_date", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: semesters = [] } = useQuery({
    queryKey: ["semesters-list"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type, start_date, end_date, is_current, exam_start, exam_end").order("start_date", { ascending: false });
      return data ?? [];
    },
  });

  const examIds = useMemo(() => (exams as any[]).map((e) => e.id), [exams]);

  const { data: protocols = [] } = useQuery({
    queryKey: ["exam-archive-protocols", examIds],
    enabled: examIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exam_protocols")
        .select("id, exam_id, protocol_number, status, generated_at, signed_at")
        .in("exam_id", examIds);
      if (error) throw error;
      return data ?? [];
    },
  });

  const protocolMap = useMemo(() => new Map((protocols as any[]).map((p) => [p.exam_id, p])), [protocols]);

  const currentSemesterId = useMemo(() => (semesters as any[]).find((s) => s.is_current)?.id ?? null, [semesters]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (exams as any[]).filter((e) => {
      if (sessionFilter !== "all" && e.session !== sessionFilter) return false;
      if (semesterFilter !== "all" && e.semester_id !== semesterFilter) return false;
      if (!q) return true;
      return `${(e.subject as any)?.name_tg ?? ""} ${(e.group as any)?.name ?? ""}`.toLowerCase().includes(q);
    });
  }, [exams, search, sessionFilter, semesterFilter]);

  const stats = useMemo(() => {
    const total = (exams as any[]).length;
    const thisSemester = currentSemesterId ? (exams as any[]).filter((e) => e.semester_id === currentSemesterId).length : 0;
    const signed = (protocols as any[]).filter((p) => p.status === "signed").length;
    const withoutSigned = total - signed;
    return { total, thisSemester, signed, withoutSigned };
  }, [exams, protocols, currentSemesterId]);

  const semesterLabel = (s: any) => {
    if (!s) return "—";
    const typeLabel = s.type === "autumn" ? "Тирамоҳ" : s.type === "spring" ? "Баҳор" : s.type;
    return `${typeLabel} ${new Date(s.start_date).getFullYear()}${s.is_current ? " · ҷорӣ" : ""}`;
  };

  const handleExport = () => {
    const rows = filtered.map((e: any) => {
      const p = protocolMap.get(e.id);
      return {
        "Фан": e.subject?.name_tg ?? "",
        "Рамз": e.subject?.code ?? "",
        "Гурӯҳ": e.group?.name ?? "",
        "Навъи сесия": SESSION_LABELS[e.session] ?? e.session,
        "Сана": e.exam_date ? format(new Date(e.exam_date), "dd.MM.yyyy HH:mm") : "",
        "Давомнокӣ (дақ.)": e.duration_minutes ?? "",
        "Толор": e.classroom ? `${e.classroom.building}-${e.classroom.number}` : "",
        "Статуси протокол": p ? (PROTOCOL_LABELS[p.status] ?? p.status) : NO_PROTOCOL_LABEL,
        "Рақами протокол": p?.protocol_number ?? "",
      };
    });
    downloadCsv(`boygonii-imtihonho-${format(new Date(), "yyyy-MM-dd")}.csv`, rows);
  };

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Бойгонии имтиҳонҳо</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Феҳристи таърихии имтиҳонҳои бойгонишуда ва статуси протоколҳои онҳо</p>
        </div>
        <Button onClick={handleExport} variant="outline" className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl" disabled={filtered.length === 0}>
          <Download className="h-3.5 w-3.5" />
          Содирот CSV
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: tone("slate").bg }}>
            <Archive style={{ width: 16, height: 16, color: tone("slate").color }} strokeWidth={2} />
          </div>
          <div>
            <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>
              {isLoading ? <Skeleton className="h-5 w-8" /> : stats.total}
            </p>
            <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳамагӣ бойгонишуда</p>
          </div>
        </div>

        <div className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: tone("violet").bg }}>
            <CalendarClock style={{ width: 16, height: 16, color: tone("violet").color }} strokeWidth={2} />
          </div>
          <div>
            <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>
              {isLoading ? <Skeleton className="h-5 w-8" /> : stats.thisSemester}
            </p>
            <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Дар семестри ҷорӣ</p>
          </div>
        </div>

        <div className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: tone("success").bg }}>
            <FileCheck2 style={{ width: 16, height: 16, color: tone("success").color }} strokeWidth={2} />
          </div>
          <div>
            <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>
              {isLoading ? <Skeleton className="h-5 w-8" /> : stats.signed}
            </p>
            <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Бо протоколи имзошуда</p>
          </div>
        </div>

        <div className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: tone("rose").bg }}>
            <FileX2 style={{ width: 16, height: 16, color: tone("rose").color }} strokeWidth={2} />
          </div>
          <div>
            <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>
              {isLoading ? <Skeleton className="h-5 w-8" /> : stats.withoutSigned}
            </p>
            <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Бидуни протоколи имзошуда</p>
          </div>
        </div>
      </div>

      {/* List */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <Archive className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            Имтиҳонҳои бойгонишуда
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{filtered.length}</span>
          </h3>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <div className="flex items-center gap-2 p-1.5 rounded-xl w-full sm:w-[220px]" style={{ background: "hsl(var(--muted)/0.4)", border: "1px solid hsl(var(--border))" }}>
              <Search className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
              <input
                type="text"
                placeholder="Фан, гурӯҳ..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full h-6 text-[12.5px] bg-transparent border-0 outline-none"
                style={{ color: "hsl(var(--foreground))" }}
              />
              {search && (
                <button type="button" onClick={() => setSearch("")} className="flex items-center flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <Select value={sessionFilter} onValueChange={setSessionFilter}>
              <SelectTrigger className="h-9 w-full sm:w-[160px] rounded-xl text-[12.5px]">
                <SelectValue placeholder="Ҳама навъ" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Ҳама навъ</SelectItem>
                {Object.entries(SESSION_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={semesterFilter} onValueChange={setSemesterFilter}>
              <SelectTrigger className="h-9 w-full sm:w-[180px] rounded-xl text-[12.5px]">
                <SelectValue placeholder="Ҳама семестр" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Ҳама семестр</SelectItem>
                {(semesters as any[]).map((s) => (
                  <SelectItem key={s.id} value={s.id}>{semesterLabel(s)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {isLoading ? (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="px-5 py-3.5">
                <Skeleton className="h-10 w-full" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3 text-center px-6">
            <Archive className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
              {exams.length === 0
                ? "Ҳанӯз ягон имтиҳон ба бойгонӣ нагузаштааст"
                : "Аз рӯи филтр имтиҳон ёфт нашуд"}
            </p>
            {exams.length === 0 && (
              <p className="text-[12px] max-w-md" style={{ color: "hsl(var(--muted-foreground))" }}>
                Имтиҳон танҳо баъд аз он ки ҳолаташ то «Тамомшуда» расид ва сипас дастӣ ба «Бойгонӣ» гузаронида шуд, дар ин ҷо пайдо мешавад — дар{" "}
                <button type="button" onClick={() => navigate("/exam-manager/sessions")} className="font-semibold underline underline-offset-2" style={{ color: "hsl(258 76% 50%)" }}>
                  Сесияҳои имтиҳон
                </button>{" "}
                тугмаи «Бойгонӣ»-ро пас аз тамом шудани имтиҳон пахш кунед.
              </p>
            )}
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {filtered.map((exam: any) => {
              const sTone = tone(SESSION_TONES[exam.session]);
              const protocol = protocolMap.get(exam.id);
              const pTone = tone(protocol ? PROTOCOL_TONES[protocol.status] : NO_PROTOCOL_TONE);
              return (
                <div
                  key={exam.id}
                  className="group flex items-center gap-3.5 px-5 py-3.5 transition-colors flex-wrap cursor-pointer"
                  onClick={() => navigate(`/exam-manager/sessions/${exam.id}`)}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                >
                  <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: sTone.bg }}>
                    <GanttChartSquare style={{ width: 16, height: 16, color: sTone.color }} strokeWidth={2} />
                  </div>

                  <div className="min-w-[160px]">
                    <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{displayTitle(exam)}</p>
                    <p className="text-[10.5px] font-semibold tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {(exam.subject as any)?.code ?? "—"}
                    </p>
                  </div>

                  <div className="hidden md:flex flex-col">
                    <div className="flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                      <Calendar className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                      {exam.exam_date ? format(new Date(exam.exam_date), "dd.MM.yyyy HH:mm") : "—"}
                    </div>
                    <div className="flex items-center gap-1.5 text-[10.5px] font-medium mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <Clock className="h-2.5 w-2.5" />
                      {exam.duration_minutes} дақ.
                    </div>
                  </div>

                  <div className="hidden lg:flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                    <Building2 className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                    {exam.classroom ? `${(exam.classroom as any).building}-${(exam.classroom as any).number}` : "Толор таъин нашуд"}
                  </div>

                  <div className="flex items-center gap-2 ml-auto">
                    <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: sTone.bg, color: sTone.color }}>
                      {SESSION_LABELS[exam.session] ?? exam.session}
                    </Badge>
                    <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: pTone.bg, color: pTone.color }}>
                      {protocol ? (PROTOCOL_LABELS[protocol.status] ?? protocol.status) : NO_PROTOCOL_LABEL}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
