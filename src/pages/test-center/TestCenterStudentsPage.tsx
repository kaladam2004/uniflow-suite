import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Users, CheckCircle, XCircle, BarChart3, Search,
  ChevronLeft, ChevronRight, Clock,
} from "lucide-react";
import { format } from "date-fns";
import { initials } from "@/lib/utils";

function StatCard({ label, value, icon: Icon, color, bg }: { label: string; value: number | string; icon: any; color: string; bg: string }) {
  return (
    <div className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: bg }}>
        <Icon style={{ width: 16, height: 16, color }} strokeWidth={2} />
      </div>
      <div>
        <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{value}</p>
        <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</p>
      </div>
    </div>
  );
}

function ScoreBar({ score, maxScore }: { score: number | null; maxScore: number | null }) {
  if (score === null || maxScore === null || maxScore === 0) {
    return <span className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>—</span>;
  }
  const pct = Math.min(100, Math.round((score / maxScore) * 100));
  const color = pct >= 70 ? "hsl(160 70% 40%)" : pct >= 50 ? "hsl(38 92% 50%)" : "hsl(0 72% 55%)";
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold" style={{ color: "hsl(var(--foreground))" }}>{score}/{maxScore}</span>
        <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{pct}%</span>
      </div>
      <div className="h-1.5 rounded-full w-24" style={{ background: "hsl(var(--muted))" }}>
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

const FILTER_TABS = [
  { value: "all",    label: "Ҳама" },
  { value: "passed", label: "Гузашт" },
  { value: "failed", label: "Нагузашт" },
];

export default function TestCenterStudentsPage() {
  const [search, setSearch] = useState("");
  const [passFilter, setPassFilter] = useState("all");
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const { data: attempts = [], isLoading } = useQuery({
    queryKey: ["tc-students-attempts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_attempts")
        .select(`
          id, score, max_score, is_passed, submitted_at, percent, status,
          quiz_set:quiz_sets!quiz_attempts_quiz_set_id_fkey(title),
          student:students!quiz_attempts_student_id_fkey(
            student_id_number,
            profile:profiles!students_profile_fkey(first_name, last_name)
          )
        `)
        .order("submitted_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return attempts.filter((r: any) => {
      if (passFilter === "passed" && r.is_passed !== true) return false;
      if (passFilter === "failed" && r.is_passed !== false) return false;
      if (!q) return true;
      const name = `${r.student?.profile?.last_name ?? ""} ${r.student?.profile?.first_name ?? ""}`.toLowerCase();
      const quiz = (r.quiz_set?.title ?? "").toLowerCase();
      const sid  = String(r.student?.student_id_number ?? "").toLowerCase();
      return name.includes(q) || quiz.includes(q) || sid.includes(q);
    });
  }, [attempts, search, passFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pagedRows  = filtered.slice((page - 1) * pageSize, page * pageSize);

  const passed   = attempts.filter((r: any) => r.is_passed === true).length;
  const failed   = attempts.filter((r: any) => r.is_passed === false).length;
  const passRate = attempts.length > 0 ? Math.round((passed / attempts.length) * 100) : 0;

  return (
    <div className="space-y-5 w-full">

      {/* Header */}
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Натиҷаҳои донишҷӯён</h1>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Кӯшишҳо ва натиҷаҳои тестӣ</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Умумии кӯшишҳо" value={attempts.length} icon={Users}       color="hsl(258 76% 50%)" bg="hsl(258 83% 58% / 0.12)" />
        <StatCard label="Гузаштааст"      value={passed}          icon={CheckCircle} color="hsl(160 68% 30%)" bg="hsl(160 70% 36% / 0.12)" />
        <StatCard label="Нагузаштааст"    value={failed}          icon={XCircle}     color="hsl(0 72% 44%)"   bg="hsl(0 84% 60% / 0.12)" />
        <StatCard label="Фоизи гузаштан"  value={`${passRate}%`}  icon={BarChart3}   color="hsl(217 80% 48%)" bg="hsl(217 91% 60% / 0.12)" />
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex flex-wrap gap-2">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => { setPassFilter(tab.value); setPage(1); }}
              className="px-3 py-1.5 rounded-full text-xs font-semibold transition-colors"
              style={passFilter === tab.value
                ? { background: "hsl(258 76% 50%)", color: "#fff" }
                : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 p-1.5 rounded-xl max-w-xs w-full" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input
              type="text"
              placeholder="Ном, ID, номи тест..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none"
              style={{ color: "hsl(var(--foreground))" }}
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        {isLoading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-2 rounded-full animate-spin mx-auto" style={{ borderColor: "hsl(258 76% 50%)", borderTopColor: "transparent" }} />
            <p className="text-sm mt-3" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</p>
          </div>
        ) : pagedRows.length === 0 ? (
          <div className="p-16 text-center">
            <Users className="h-12 w-12 mx-auto mb-3" style={{ color: "hsl(var(--muted-foreground))", opacity: 0.35 }} />
            <p className="text-sm font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>Натиҷа ёфт нашуд</p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr style={{ borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--muted) / 0.4)" }}>
                <th className="text-left px-5 py-3 text-xs font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ</th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wide hidden md:table-cell" style={{ color: "hsl(var(--muted-foreground))" }}>Тест</th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wide hidden sm:table-cell" style={{ color: "hsl(var(--muted-foreground))" }}>Натиҷа</th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳолат</th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wide hidden lg:table-cell" style={{ color: "hsl(var(--muted-foreground))" }}>Сана</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
              {pagedRows.map((r: any) => {
                const passed = r.is_passed === true;
                const failed = r.is_passed === false;
                return (
                  <tr
                    key={r.id}
                    className="transition-colors hover:bg-[hsl(var(--accent))]"
                    style={{ background: failed ? "hsl(0 84% 60% / 0.04)" : passed ? "hsl(160 70% 36% / 0.04)" : undefined }}
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9 flex-shrink-0">
                          <AvatarFallback className="text-[11px] font-bold" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                            {initials(r.student?.profile?.first_name, r.student?.profile?.last_name)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="text-sm font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                            {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                          </p>
                          <p className="text-[11px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>{r.student?.student_id_number ?? "—"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 hidden md:table-cell max-w-[200px]">
                      <p className="text-xs font-medium line-clamp-2" style={{ color: "hsl(var(--foreground))" }}>{r.quiz_set?.title ?? "—"}</p>
                    </td>
                    <td className="px-4 py-3.5 hidden sm:table-cell">
                      <ScoreBar score={r.score} maxScore={r.max_score} />
                    </td>
                    <td className="px-4 py-3.5">
                      {r.is_passed === null ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "hsl(215 14% 45% / 0.12)", color: "hsl(215 14% 40%)" }}>
                          <span className="w-1.5 h-1.5 rounded-full" style={{ background: "hsl(215 14% 40%)" }} />Якмия нест
                        </span>
                      ) : r.is_passed ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>
                          <span className="w-1.5 h-1.5 rounded-full" style={{ background: "hsl(160 68% 30%)" }} />Гузашт
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "hsl(0 84% 60% / 0.12)", color: "hsl(0 72% 44%)" }}>
                          <span className="w-1.5 h-1.5 rounded-full" style={{ background: "hsl(0 72% 44%)" }} />Нагузашт
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 hidden lg:table-cell">
                      <div className="flex items-center gap-1.5 text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
                        <Clock className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                        {r.submitted_at ? format(new Date(r.submitted_at), "dd.MM.yyyy HH:mm") : "—"}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-5 py-3.5 flex items-center justify-between" style={{ borderTop: "1px solid hsl(var(--border))" }}>
            <p className="text-xs font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{filtered.length} кӯшиш · Саҳифа {page} / {totalPages}</p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="rounded-xl h-8 w-8 p-0" disabled={page === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="outline" className="rounded-xl h-8 w-8 p-0" disabled={page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
