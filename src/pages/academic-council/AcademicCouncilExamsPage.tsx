import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  ShieldCheck, Calendar, Clock, Search, X,
  CheckCircle, MapPin, User, BookOpen, Users, AlertTriangle,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useState, useMemo } from "react";

const SEMESTER_LABEL: Record<string, string> = { autumn: "Тирамоҳ", spring: "Баҳор", summer: "Тобистон" };

const SESSION_LABELS: Record<string, string> = {
  regular: "Асосӣ",
  retake1: "Такрорӣ-1",
  retake2: "Такрорӣ-2",
  commission: "Комиссия",
};

const TONE_STYLES: Record<string, { color: string; bg: string }> = {
  info: { color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
  success: { color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
  warn: { color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
  rose: { color: "hsl(346 72% 42%)", bg: "hsl(346 78% 52% / 0.12)" },
  violet: { color: "hsl(263 76% 52%)", bg: "hsl(263 80% 60% / 0.12)" },
  neutral: { color: "hsl(var(--muted-foreground))", bg: "hsl(var(--muted))" },
};

const SESSION_TONES: Record<string, string> = {
  regular: "violet",
  retake1: "info",
  retake2: "warn",
  commission: "rose",
};

const tone = (t: string) => TONE_STYLES[t] ?? TONE_STYLES.neutral;

interface ExamRow {
  id: string;
  semester_id: string;
  exam_date: string;
  duration_minutes: number;
  session: string;
  status: string;
  is_published: boolean;
  examiner_id: string;
  subject: { name_tg: string; code: string };
  group: { name: string; faculty: { name_tg: string } };
  classroom: { building: string; number: string } | null;
}

interface ExaminerProfile {
  first_name: string;
  last_name: string;
}

export default function AcademicCouncilExamsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "pending" | "approved">("pending");
  const [semesterFilter, setSemesterFilter] = useState<string>("all");

  const { data: semesters = [] } = useQuery({
    queryKey: ["ac-exams-semesters"],
    queryFn: async () => {
      const { data } = await supabase
        .from("semesters")
        .select("id, type, is_current, start_date, exam_start, exam_end, academic_year:academic_years(name)")
        .order("start_date", { ascending: false });
      return data ?? [];
    },
  });

  const { data, isLoading } = useQuery({
    queryKey: ["council-exams"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exams")
        .select(`
          id, semester_id, exam_date, duration_minutes, session, status, is_published, examiner_id,
          subject:subjects(name_tg, code),
          group:groups!inner(name, faculty:faculties(name_tg)),
          classroom:classrooms(building, number)
        `)
        .order("exam_date", { ascending: true });

      if (error) throw error;
      const exams = (data ?? []) as unknown as ExamRow[];

      // exams.examiner_id has no declared FK (raw "profiles.user_id" by convention
      // only), so an embedded profiles(...) select would fail — resolved as a
      // separate query, same pattern used in ExamSessionsPage's loadTeachers.
      const examinerIds = [...new Set(exams.map((e) => e.examiner_id).filter(Boolean))];
      let examinerMap = new Map<string, ExaminerProfile>();
      if (examinerIds.length) {
        const { data: profs } = await supabase
          .from("profiles")
          .select("user_id, first_name, last_name")
          .in("user_id", examinerIds);
        examinerMap = new Map((profs ?? []).map((p: any) => [p.user_id, p]));
      }

      return { exams, examinerMap };
    },
  });

  const exams = data?.exams ?? [];
  const examinerMap = data?.examinerMap ?? new Map<string, ExaminerProfile>();

  const filteredExams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exams.filter((e) => {
      const matchesSearch = !q || e.subject.name_tg.toLowerCase().includes(q) || e.group.name.toLowerCase().includes(q);
      const matchesFilter = filter === "all" || (filter === "pending" && !e.is_published) || (filter === "approved" && e.is_published);
      const matchesSemester = semesterFilter === "all" || e.semester_id === semesterFilter;
      return matchesSearch && matchesFilter && matchesSemester;
    });
  }, [exams, search, filter, semesterFilter]);

  const counts = useMemo(() => ({
    pending: exams.filter((e) => !e.is_published).length,
    approved: exams.filter((e) => e.is_published).length,
    all: exams.length,
  }), [exams]);

  const handleApprove = async (id: string) => {
    try {
      const { error } = await supabase
        .from("exams")
        .update({ is_published: true, status: "scheduled" })
        .eq("id", id);

      if (error) throw error;
      toast.success("Имтиҳон тасдиқ шуд ва ба ҷадвал илова гардид");
      qc.invalidateQueries({ queryKey: ["council-exams"] });
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const handleReject = async (id: string) => {
    try {
      const { error } = await supabase
        .from("exams")
        .update({ status: "draft", is_published: false })
        .eq("id", id);

      if (error) throw error;
      toast.info("Имтиҳон барои ислоҳ баргардонида шуд");
      qc.invalidateQueries({ queryKey: ["council-exams"] });
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4" style={{ color: "hsl(263 76% 52%)" }} />
            <span className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>
              Шӯрои Олимон
            </span>
          </div>
          <h1 className="text-[22px] font-bold tracking-tight mt-0.5" style={{ color: "hsl(var(--foreground))" }}>Тасдиқи ҷадвали имтиҳонҳо</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Баррасӣ ва тасдиқи нақшаи сессияҳои имтиҳонии факултетҳо</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input
              type="text"
              placeholder="Ҷустуҷӯ бо фан ё гурӯҳ..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none"
              style={{ color: "hsl(var(--foreground))" }}
            />
          </div>
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="flex items-center text-[11px] px-2 py-1 rounded-lg hover:bg-[hsl(var(--accent))] transition-colors"
              style={{ color: "hsl(var(--muted-foreground))" }}
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <Select value={semesterFilter} onValueChange={setSemesterFilter}>
          <SelectTrigger className="h-9 w-full sm:w-[200px] rounded-xl text-[12.5px]">
            <SelectValue placeholder="Ҳама семестр" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Ҳама семестр</SelectItem>
            {(semesters as any[]).map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.academic_year?.name ?? ""} · {SEMESTER_LABEL[s.type] ?? s.type}{s.is_current ? " · ҷорӣ" : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-1.5 flex-wrap">
          {([
            { key: "pending" as const, label: "Дар интизор" },
            { key: "approved" as const, label: "Тасдиқшуда" },
            { key: "all" as const, label: "Ҳама" },
          ]).map((f) => {
            const isOn = filter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className="text-[11.5px] font-semibold px-3 py-1.5 rounded-lg transition-colors"
                style={isOn
                  ? { background: "hsl(var(--muted))", color: "hsl(var(--foreground))", border: "1px solid hsl(var(--border))" }
                  : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}
              >
                {f.label} {counts[f.key] > 0 && <span className="tabular-nums">({counts[f.key]})</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-40 w-full rounded-2xl" />)}
        </div>
      ) : filteredExams.length === 0 ? (
        <div className="py-20 flex flex-col items-center gap-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px dashed hsl(var(--border))" }}>
          <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
            <ShieldCheck className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          </div>
          <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
            {filter === "pending" && exams.length > 0 ? "Дар интизор ягон имтиҳон нест" : "Имтиҳон ёфт нашуд"}
          </p>
          {filter === "pending" && exams.length > 0 && (
            <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
              Ҳамаи имтиҳонҳои мавҷуда аллакай тасдиқ шудаанд — филтри «Ҳама»-ро санҷед.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredExams.map((exam) => {
            const sTone = tone(SESSION_TONES[exam.session]);
            const examiner = examinerMap.get(exam.examiner_id);
            return (
              <div key={exam.id} className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="flex flex-col lg:flex-row">
                  <div className="p-6 lg:w-2/3 space-y-5">
                    <div className="flex items-start gap-4">
                      <div className="h-11 w-11 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "hsl(var(--primary)/0.1)" }}>
                        <BookOpen className="h-5 w-5" style={{ color: "hsl(var(--primary))" }} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }}>
                            {exam.group.faculty.name_tg}
                          </Badge>
                          <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: sTone.bg, color: sTone.color }}>
                            {SESSION_LABELS[exam.session] ?? exam.session}
                          </Badge>
                        </div>
                        <h4 className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{exam.subject.name_tg}</h4>
                        <div className="flex items-center gap-1.5 mt-1">
                          <Users className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                          <span className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{exam.group.name}</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4" style={{ borderTop: "1px solid hsl(var(--border))" }}>
                      <div className="space-y-1">
                        <p className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Сана</p>
                        <div className="flex items-center gap-1.5 text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                          <Calendar className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                          {format(new Date(exam.exam_date), "dd.MM.yyyy")}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <p className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Вақт</p>
                        <div className="flex items-center gap-1.5 text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                          <Clock className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                          {format(new Date(exam.exam_date), "HH:mm")}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <p className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Синфхона</p>
                        <div className="flex items-center gap-1.5 text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                          <MapPin className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                          {exam.classroom ? `${exam.classroom.building}-${exam.classroom.number}` : "—"}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <p className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Муаллим</p>
                        <div className="flex items-center gap-1.5 text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                          <User className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                          {examiner ? `${examiner.last_name} ${examiner.first_name?.[0] ?? ""}.` : "—"}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="lg:w-1/3 p-6 flex flex-col justify-between gap-5" style={{ background: "hsl(var(--muted)/0.3)", borderTop: "1px solid hsl(var(--border))" }}>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4" style={{ color: exam.is_published ? "hsl(160 68% 30%)" : "hsl(38 84% 38%)" }} />
                        <span className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>
                          Ҳолат: {exam.is_published ? "Тасдиқшуда" : "Дар интизор"}
                        </span>
                      </div>
                      <p className="text-[12px] leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {exam.is_published
                          ? "Ин имтиҳон расман тасдиқ шудааст ва дар ҷадвал нишон дода мешавад."
                          : "Ин дархост дар ҳолати баррасӣ қарор дорад. Лутфан маълумотро санҷида, қарор қабул кунед."}
                      </p>
                    </div>

                    <div className="flex gap-2">
                      {!exam.is_published ? (
                        <>
                          <Button
                            variant="outline"
                            onClick={() => handleReject(exam.id)}
                            className="flex-1 rounded-xl h-10 text-[12px] font-semibold"
                          >
                            Рад кардан
                          </Button>
                          <Button
                            onClick={() => handleApprove(exam.id)}
                            className="flex-1 rounded-xl h-10 text-[12px] font-semibold gap-1.5"
                          >
                            Тасдиқ <CheckCircle className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      ) : (
                        <div className="w-full flex items-center justify-center gap-2 p-2.5 rounded-xl" style={{ background: "hsl(160 70% 36% / 0.1)", color: "hsl(160 68% 30%)", border: "1px solid hsl(160 68% 30% / 0.25)" }}>
                          <ShieldCheck className="h-4 w-4" />
                          <span className="text-[11.5px] font-semibold">Тасдиқ шудааст</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
