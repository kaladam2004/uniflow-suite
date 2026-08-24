import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { TrendingUp, Users, BookOpen, AlertTriangle, Search, ArrowUpRight, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCuratorGroup } from "./useCuratorGroup";
import { studentName, useCurrentSemester, useCuratorStudents, useCuratorSubjects } from "./curatorData";

type RatingRow = { student_id: string; kind: "R1" | "R2"; score: number };
type TierFilter = "all" | "excellent" | "good" | "satisfactory" | "risk" | "noData";

const TIER_OPTIONS: { value: TierFilter; label: string }[] = [
  { value: "all", label: "Ҳамаи сатҳҳо" },
  { value: "excellent", label: "Аъло (≥90)" },
  { value: "good", label: "Хуб (76–89)" },
  { value: "satisfactory", label: "Қаноатбахш (70–75)" },
  { value: "risk", label: "Хатар (<70)" },
  { value: "noData", label: "Бе баҳо" },
];

function tierOf(avg: number | null): TierFilter {
  if (avg === null) return "noData";
  if (avg >= 90) return "excellent";
  if (avg >= 76) return "good";
  if (avg >= 70) return "satisfactory";
  return "risk";
}

const statusFor = (avg: number | null) => {
  if (avg === null) return { label: "Маълумот нест", variant: "secondary" as const };
  if (avg >= 90) return { label: "Аъло", variant: "default" as const };
  if (avg >= 76) return { label: "Хуб", variant: "default" as const };
  if (avg >= 70) return { label: "Қаноатбахш", variant: "secondary" as const };
  return { label: "Хатар", variant: "destructive" as const };
};

const statusStyle = (avg: number | null): React.CSSProperties => {
  if (avg === null) return { background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };
  if (avg >= 90) return { background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" };
  if (avg >= 76) return { background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" };
  if (avg >= 70) return { background: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)" };
  return { background: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" };
};

export default function CuratorRatingsPage() {
  const navigate = useNavigate();
  const { groupId, group, loading } = useCuratorGroup();
  const [subjectId, setSubjectId] = useState("");
  const [q, setQ] = useState("");
  const [tierFilter, setTierFilter] = useState<TierFilter>("all");
  const semesterQuery = useCurrentSemester("curator-ratings-active-semester");
  const semester = semesterQuery.data;
  const subjectsQuery = useCuratorSubjects(groupId, semester?.id);
  const studentsQuery = useCuratorStudents(groupId);
  const subjects = subjectsQuery.data ?? [];
  const students = studentsQuery.data ?? [];

  useEffect(() => {
    if (subjects.length === 0) {
      if (subjectId) setSubjectId("");
      return;
    }
    if (!subjectId || !subjects.some((s) => s.id === subjectId)) setSubjectId(subjects[0].id);
  }, [subjects, subjectId]);

  const studentIds = useMemo(() => students.map((s) => s.id), [students]);

  const ratingsQuery = useQuery({
    queryKey: ["curator-ratings", groupId, subjectId, semester?.id, studentIds.join(",")],
    enabled: !!groupId && !!subjectId && !!semester && studentIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ratings")
        .select("student_id, kind, score")
        .eq("group_id", groupId!)
        .eq("subject_id", subjectId)
        .eq("semester_id", semester!.id)
        .in("student_id", studentIds);
      if (error) throw error;
      return (data ?? []) as RatingRow[];
    },
  });

  const finalsQuery = useQuery({
    queryKey: ["curator-ratings-finals", groupId, subjectId, semester?.id, studentIds.join(",")],
    enabled: !!groupId && !!subjectId && !!semester && studentIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("final_results")
        .select("student_id, r1_score, r2_score, final_score, letter_grade")
        .eq("subject_id", subjectId)
        .eq("semester_id", semester!.id)
        .in("student_id", studentIds);
      if (error) throw error;
      return data ?? [];
    },
  });

  const ratingMap = useMemo(() => {
    const map = new Map<string, { R1?: number; R2?: number; final?: number | null; letter?: string | null }>();
    (finalsQuery.data ?? []).forEach((r: any) => {
      map.set(r.student_id, {
        R1: r.r1_score == null ? undefined : Number(r.r1_score),
        R2: r.r2_score == null ? undefined : Number(r.r2_score),
        final: r.final_score == null ? null : Number(r.final_score),
        letter: r.letter_grade,
      });
    });
    (ratingsQuery.data ?? []).forEach((r) => {
      const row = map.get(r.student_id) ?? {};
      row[r.kind] = Number(r.score);
      map.set(r.student_id, row);
    });
    return map;
  }, [ratingsQuery.data, finalsQuery.data]);

  const rows = students.map((s) => {
    const r = ratingMap.get(s.id);
    const values = [r?.R1, r?.R2].filter((v): v is number => typeof v === "number" && v >= 0);
    const avg = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
    return { student: s, rating: r, avg, status: statusFor(avg) };
  });

  const groupAvg = rows.filter((r) => r.avg !== null).length
    ? rows.filter((r) => r.avg !== null).reduce((sum, row) => sum + row.avg!, 0) / rows.filter((r) => r.avg !== null).length
    : null;
  const lowCount = rows.filter((r) => r.avg !== null && r.avg < 70).length;
  const isLoading = loading || semesterQuery.isLoading || subjectsQuery.isLoading || studentsQuery.isLoading || ratingsQuery.isLoading || finalsQuery.isLoading;
  const error = semesterQuery.error || subjectsQuery.error || studentsQuery.error || ratingsQuery.error || finalsQuery.error;

  const visibleRows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((row) => {
      if (needle && !studentName(row.student).toLowerCase().includes(needle)) return false;
      if (tierFilter !== "all" && tierOf(row.avg) !== tierFilter) return false;
      return true;
    });
  }, [rows, q, tierFilter]);

  const tierCounts = useMemo(() => {
    const scored = rows.filter((r) => r.avg !== null);
    return {
      excellent: scored.filter((r) => r.avg! >= 90).length,
      good: scored.filter((r) => r.avg! >= 76 && r.avg! < 90).length,
      satisfactory: scored.filter((r) => r.avg! >= 70 && r.avg! < 76).length,
      risk: scored.filter((r) => r.avg! < 70).length,
      noData: rows.length - scored.length,
      total: rows.length,
    };
  }, [rows]);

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
          <TrendingUp className="h-8 w-8" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-[18px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Гурӯҳ таъин нашудааст</h2>
          <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Шумо ба ҳеҷ гурӯҳе ҳамчун куратор вобаста нестед.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Рейтингҳои гурӯҳ</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>R1/R2 ва нишондиҳандаҳои фанҳо · {group?.name}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            <Input
              placeholder="Номи донишҷӯ..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="pl-9 h-9 w-full sm:w-[200px] rounded-xl text-[13px]"
            />
          </div>
          <Select value={tierFilter} onValueChange={(v) => setTierFilter(v as TierFilter)}>
            <SelectTrigger className="w-full sm:w-48 h-9 rounded-xl text-[12.5px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TIER_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={subjectId} onValueChange={setSubjectId} disabled={subjects.length === 0}>
            <SelectTrigger className="w-full sm:w-72 h-9 rounded-xl text-[12.5px]">
              <SelectValue placeholder="Фанро интихоб кунед" />
            </SelectTrigger>
            <SelectContent>
              {subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Маълумот гирифта нашуд</AlertTitle>
          <AlertDescription>{(error as Error).message}</AlertDescription>
        </Alert>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Донишҷӯён", value: students.length, icon: Users, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
          { label: "Фанҳо", value: subjects.length, icon: BookOpen, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
          { label: "Миёнаи гурӯҳ", value: groupAvg === null ? "—" : groupAvg.toFixed(1), icon: TrendingUp, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
          { label: "Дар хавф", value: lowCount, icon: AlertTriangle, color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.1)" },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Tier distribution */}
      {!isLoading && tierCounts.total > 0 && (
        <div className="rounded-2xl p-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Тақсимоти сатҳи донишҷӯён</h2>
            <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{tierCounts.total} донишҷӯ</span>
          </div>
          <div className="h-3 w-full rounded-full overflow-hidden flex" style={{ background: "hsl(var(--muted))" }}>
            {tierCounts.excellent > 0 && <div style={{ width: `${(tierCounts.excellent / tierCounts.total) * 100}%`, background: "hsl(160 84% 39%)" }} />}
            {tierCounts.good > 0 && <div style={{ width: `${(tierCounts.good / tierCounts.total) * 100}%`, background: "hsl(217 91% 60%)" }} />}
            {tierCounts.satisfactory > 0 && <div style={{ width: `${(tierCounts.satisfactory / tierCounts.total) * 100}%`, background: "hsl(38 92% 50%)" }} />}
            {tierCounts.risk > 0 && <div style={{ width: `${(tierCounts.risk / tierCounts.total) * 100}%`, background: "hsl(0 84% 60%)" }} />}
            {tierCounts.noData > 0 && <div style={{ width: `${(tierCounts.noData / tierCounts.total) * 100}%`, background: "hsl(var(--border))" }} />}
          </div>
          <div className="flex items-center gap-4 flex-wrap mt-3 text-[11.5px]">
            <span className="flex items-center gap-1.5" style={{ color: "hsl(var(--foreground))" }}><span className="h-2 w-2 rounded-full" style={{ background: "hsl(160 84% 39%)" }} />Аъло (≥90): <b>{tierCounts.excellent}</b></span>
            <span className="flex items-center gap-1.5" style={{ color: "hsl(var(--foreground))" }}><span className="h-2 w-2 rounded-full" style={{ background: "hsl(217 91% 60%)" }} />Хуб (76–89): <b>{tierCounts.good}</b></span>
            <span className="flex items-center gap-1.5" style={{ color: "hsl(var(--foreground))" }}><span className="h-2 w-2 rounded-full" style={{ background: "hsl(38 92% 50%)" }} />Қаноатбахш (70–75): <b>{tierCounts.satisfactory}</b></span>
            <span className="flex items-center gap-1.5" style={{ color: "hsl(var(--foreground))" }}><span className="h-2 w-2 rounded-full" style={{ background: "hsl(0 84% 60%)" }} />Хатар (&lt;70): <b>{tierCounts.risk}</b></span>
            {tierCounts.noData > 0 && <span className="flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}><span className="h-2 w-2 rounded-full" style={{ background: "hsl(var(--border))" }} />Бе баҳо: <b>{tierCounts.noData}</b></span>}
          </div>
        </div>
      )}

      {/* Ratings Table */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center gap-2 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <TrendingUp className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
          <h2 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Ҷадвали рейтинг</h2>
          <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg ml-auto" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{students.length}</span>
        </div>

        {isLoading ? (
          <div className="p-5 space-y-2">
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)}
          </div>
        ) : subjects.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <BookOpen className="h-10 w-10" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Барои ин гурӯҳ фан ёфт нашуд</p>
          </div>
        ) : students.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <Users className="h-10 w-10" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ ёфт нашуд</p>
          </div>
        ) : visibleRows.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <Search className="h-10 w-10" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Тибқи филтр донишҷӯ ёфт нашуд</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                  <th className="text-left px-5 py-3 text-[10.5px] font-semibold uppercase tracking-widest w-10" style={{ color: "hsl(var(--muted-foreground))" }}>#</th>
                  <th className="text-left px-5 py-3 text-[10.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ</th>
                  <th className="text-center px-3 py-3 text-[10.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>R1</th>
                  <th className="text-center px-3 py-3 text-[10.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>R2</th>
                  <th className="text-center px-3 py-3 text-[10.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Миёна</th>
                  <th className="text-center px-3 py-3 text-[10.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Финалӣ</th>
                  <th className="text-center px-3 py-3 text-[10.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳолат</th>
                  <th className="text-left px-3 py-3 text-[10.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Транскрипт</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row, index) => (
                  <tr
                    key={row.student.id}
                    className="cursor-pointer transition-colors"
                    style={{ borderBottom: index < visibleRows.length - 1 ? "1px solid hsl(var(--border))" : "none" }}
                    onClick={() => navigate(`/shared/students/${row.student.id}`)}
                    onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                  >
                    <td className="px-5 py-3.5 text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{index + 1}</td>
                    <td className="px-5 py-3.5">
                      <div className="text-[13px] font-semibold whitespace-nowrap" style={{ color: "hsl(var(--foreground))" }}>{studentName(row.student)}</div>
                      <div className="text-[10.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{row.student.student_id_number ?? "—"}</div>
                    </td>
                    <td className="px-3 py-3.5 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{row.rating?.R1 === -1 ? "НБ" : (row.rating?.R1 ?? "—")}</td>
                    <td className="px-3 py-3.5 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{row.rating?.R2 === -1 ? "НБ" : (row.rating?.R2 ?? "—")}</td>
                    <td className="px-3 py-3.5 text-center text-[13px] font-bold" style={{ color: "hsl(258 76% 50%)" }}>{row.avg === null ? "—" : row.avg.toFixed(1)}</td>
                    <td className="px-3 py-3.5 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{row.rating?.final ?? row.rating?.letter ?? "—"}</td>
                    <td className="px-3 py-3.5 text-center">
                      <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-lg inline-block" style={statusStyle(row.avg)}>
                        {row.status.label}
                      </span>
                    </td>
                    <td className="px-3 py-3.5">
                      <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold" style={{ color: "hsl(258 76% 50%)" }}>
                        <FileText className="h-3.5 w-3.5" />Дидан<ArrowUpRight className="h-3 w-3" />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
