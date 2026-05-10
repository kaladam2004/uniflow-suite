import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Users, CheckCircle, XCircle, BarChart3, Search,
  ChevronLeft, ChevronRight, Clock,
} from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

function StatCard({ label, value, icon: Icon, color }: { label: string; value: number | string; icon: any; color: string }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-4">
      <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0", color)}>
        <Icon className="h-5 w-5 text-white" />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-800 leading-none">{value}</p>
        <p className="text-xs text-gray-400 mt-1 font-medium">{label}</p>
      </div>
    </div>
  );
}

function Avatar({ firstName, lastName }: { firstName?: string; lastName?: string }) {
  const initials = `${lastName?.[0] ?? ""}${firstName?.[0] ?? ""}`.toUpperCase() || "?";
  return (
    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#1e3a8a] to-[#3b82f6] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
      {initials}
    </div>
  );
}

function ScoreBar({ score, maxScore }: { score: number | null; maxScore: number | null }) {
  if (score === null || maxScore === null || maxScore === 0) return <span className="text-xs text-gray-300">—</span>;
  const pct = Math.min(100, Math.round((score / maxScore) * 100));
  const color = pct >= 70 ? "bg-emerald-400" : pct >= 50 ? "bg-amber-400" : "bg-rose-400";
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-gray-700">{score}/{maxScore}</span>
        <span className="text-[11px] text-gray-400">{pct}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-gray-100 w-24">
        <div className={cn("h-full rounded-full transition-all", color)} style={{ width: `${pct}%` }} />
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
    <div className="space-y-6">

      {/* Header */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="h-2 bg-gradient-to-r from-violet-500 to-purple-600" />
        <div className="px-6 py-5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-violet-600 flex items-center justify-center">
            <Users className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-800">Натиҷаҳои донишҷӯён</h1>
            <p className="text-xs text-gray-400 mt-0.5">Кӯшишҳо ва натиҷаҳои тестӣ</p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Умумии кӯшишҳо" value={attempts.length} icon={Users}        color="bg-[#1e3a8a]" />
        <StatCard label="Гузаштааст"      value={passed}          icon={CheckCircle}  color="bg-emerald-500" />
        <StatCard label="Нагузаштааст"    value={failed}          icon={XCircle}      color="bg-rose-500" />
        <StatCard label="Фоизи гузаштан"  value={`${passRate}%`}  icon={BarChart3}    color="bg-violet-500" />
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.value}
              onClick={() => { setPassFilter(tab.value); setPage(1); }}
              className={cn(
                "px-3 py-1.5 rounded-full text-xs font-semibold transition-colors",
                passFilter === tab.value
                  ? "bg-[#1e3a8a] text-white shadow-sm"
                  : "bg-white text-gray-500 border border-gray-200 hover:border-gray-300"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            className="pl-9 h-9 bg-white border-gray-200 rounded-xl"
            placeholder="Ном, ID, номи тест..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm text-gray-400 mt-3">Боргузорӣ...</p>
          </div>
        ) : pagedRows.length === 0 ? (
          <div className="p-16 text-center">
            <Users className="h-12 w-12 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-400">Натиҷа ёфт нашуд</p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/60">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide">Донишҷӯ</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden md:table-cell">Тест</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden sm:table-cell">Натиҷа</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide">Ҳолат</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden lg:table-cell">Сана</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {pagedRows.map((r: any) => {
                const passed = r.is_passed === true;
                const failed = r.is_passed === false;
                return (
                  <tr key={r.id} className={cn(
                    "hover:bg-gray-50/50 transition-colors",
                    failed && "bg-rose-50/20",
                    passed && "bg-emerald-50/10"
                  )}>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar
                          firstName={r.student?.profile?.first_name}
                          lastName={r.student?.profile?.last_name}
                        />
                        <div>
                          <p className="text-sm font-semibold text-gray-800">
                            {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                          </p>
                          <p className="text-[11px] text-gray-400 font-mono">{r.student?.student_id_number ?? "—"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 hidden md:table-cell max-w-[200px]">
                      <p className="text-xs font-medium text-gray-700 line-clamp-2">{r.quiz_set?.title ?? "—"}</p>
                    </td>
                    <td className="px-4 py-3.5 hidden sm:table-cell">
                      <ScoreBar score={r.score} maxScore={r.max_score} />
                    </td>
                    <td className="px-4 py-3.5">
                      {r.is_passed === null ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gray-50 text-gray-500">
                          <span className="w-1.5 h-1.5 rounded-full bg-gray-300" />Якмия нест
                        </span>
                      ) : r.is_passed ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />Гузашт
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />Нагузашт
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 hidden lg:table-cell">
                      <div className="flex items-center gap-1.5 text-xs text-gray-500">
                        <Clock className="h-3.5 w-3.5 text-gray-300" />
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
          <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-between">
            <p className="text-xs text-gray-400">{filtered.length} кӯшиш · Саҳифа {page} / {totalPages}</p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="rounded-lg h-8 w-8 p-0" disabled={page === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="outline" className="rounded-lg h-8 w-8 p-0" disabled={page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
