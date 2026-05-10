import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ClipboardList, CheckCircle, FileEdit, RefreshCw, Search,
  Play, EyeOff, Trash2, ChevronLeft, ChevronRight,
  Clock, HelpCircle, Timer,
} from "lucide-react";
import { format } from "date-fns";
import { confirmDialog } from "@/lib/confirmDialog";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type QuizStatus = "draft" | "generating" | "ready" | "published" | "failed";

const STATUS_LABEL: Record<QuizStatus, string> = {
  draft:      "Дастнавис",
  generating: "Тавлид...",
  ready:      "Тайёр",
  published:  "Нашр",
  failed:     "Хато",
};

const STATUS_DOT: Record<QuizStatus, string> = {
  draft:      "bg-gray-400",
  generating: "bg-blue-400",
  ready:      "bg-amber-400",
  published:  "bg-emerald-400",
  failed:     "bg-rose-400",
};

const STATUS_PILL: Record<QuizStatus, string> = {
  draft:      "bg-gray-50 text-gray-600",
  generating: "bg-blue-50 text-blue-700",
  ready:      "bg-amber-50 text-amber-700",
  published:  "bg-emerald-50 text-emerald-700",
  failed:     "bg-rose-50 text-rose-700",
};

const FILTER_TABS = [
  { value: "all",       label: "Ҳама" },
  { value: "draft",     label: "Дастнавис" },
  { value: "ready",     label: "Тайёр" },
  { value: "published", label: "Нашр" },
  { value: "failed",    label: "Хато" },
];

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

export default function TestCenterSessionsPage() {
  const { hasAnyRole } = useAuth();
  const canManage = hasAnyRole(["super_admin", "test_center_admin"]);
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const { data: quizzes = [], isLoading } = useQuery({
    queryKey: ["tc-sessions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_sets")
        .select("id, title, status, created_at, total_questions, time_limit_min, passing_score, difficulty")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const { data: attempts = [] } = useQuery({
    queryKey: ["tc-sessions-attempts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("quiz_attempts").select("id, quiz_set_id");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("quiz_sets").update({ status: status as any }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tc-sessions"] });
      toast.success("Ҳолат навсозӣ шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const archive = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("quiz_sets").update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tc-sessions"] });
      toast.success("Тест архив шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const attemptCountMap: Record<string, number> = {};
  for (const a of attempts as any[]) {
    attemptCountMap[a.quiz_set_id] = (attemptCountMap[a.quiz_set_id] ?? 0) + 1;
  }

  const allRows = (quizzes as any[]).map((q) => ({
    ...q,
    attemptCount: attemptCountMap[q.id] ?? 0,
  }));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRows
      .filter((r) => statusFilter === "all" || r.status === statusFilter)
      .filter((r) => !q || r.title.toLowerCase().includes(q));
  }, [allRows, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pagedRows  = filtered.slice((page - 1) * pageSize, page * pageSize);

  const stats = {
    total:     allRows.length,
    published: allRows.filter((r) => r.status === "published").length,
    draft:     allRows.filter((r) => r.status === "draft").length,
    attempts:  attempts.length,
  };

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="h-2 bg-gradient-to-r from-[#1e3a8a] to-[#3b82f6]" />
        <div className="px-6 py-5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-[#1e3a8a] flex items-center justify-center">
            <ClipboardList className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-800">Сесияҳои тестӣ</h1>
            <p className="text-xs text-gray-400 mt-0.5">Идоракунии тестҳо ва сесияҳо</p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Ҳамаи тестҳо"     value={stats.total}     icon={ClipboardList} color="bg-[#1e3a8a]" />
        <StatCard label="Нашршуда"          value={stats.published} icon={CheckCircle}   color="bg-emerald-500" />
        <StatCard label="Дастнавис"         value={stats.draft}     icon={FileEdit}      color="bg-amber-500" />
        <StatCard label="Умумии кӯшишҳо"    value={stats.attempts}  icon={RefreshCw}     color="bg-violet-500" />
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.value}
              onClick={() => { setStatusFilter(tab.value); setPage(1); }}
              className={cn(
                "px-3 py-1.5 rounded-full text-xs font-semibold transition-colors",
                statusFilter === tab.value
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
            placeholder="Номи тестро ёбед..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-2 border-[#1e3a8a] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm text-gray-400 mt-3">Боргузорӣ...</p>
          </div>
        ) : pagedRows.length === 0 ? (
          <div className="p-16 text-center">
            <ClipboardList className="h-12 w-12 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-400">Тест ёфт нашуд</p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/60">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide">Номи тест</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden md:table-cell">Маълумот</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden sm:table-cell">Саволҳо</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden sm:table-cell">Кӯшишҳо</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide">Ҳолат</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden lg:table-cell">Сана</th>
                {canManage && <th className="text-right px-5 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide">Амал</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {pagedRows.map((r: any) => {
                const status = r.status as QuizStatus;
                return (
                  <tr key={r.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#1e3a8a] to-[#3b82f6] flex items-center justify-center flex-shrink-0">
                          <ClipboardList className="h-4 w-4 text-white" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-gray-800 line-clamp-1">{r.title}</p>
                          <p className="text-[11px] text-gray-400 mt-0.5">
                            {r.passing_score ?? 60}% — гузаштан учун
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 hidden md:table-cell">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1 text-[11px] text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full font-medium">
                          <Timer className="h-3 w-3" />{r.time_limit_min ?? "—"} дақ
                        </span>
                        {r.difficulty && (
                          <span className={cn(
                            "text-[11px] px-2 py-0.5 rounded-full font-medium",
                            r.difficulty === "easy" ? "bg-emerald-50 text-emerald-600" :
                            r.difficulty === "hard" ? "bg-rose-50 text-rose-600" :
                            "bg-amber-50 text-amber-600"
                          )}>
                            {r.difficulty === "easy" ? "Осон" : r.difficulty === "hard" ? "Душвор" : "Миёна"}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-center hidden sm:table-cell">
                      <div className="flex items-center justify-center gap-1">
                        <HelpCircle className="h-3.5 w-3.5 text-gray-300" />
                        <span className="text-sm font-bold text-gray-700">{r.total_questions ?? 0}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-center hidden sm:table-cell">
                      <div className="flex items-center justify-center gap-1">
                        <RefreshCw className="h-3.5 w-3.5 text-gray-300" />
                        <span className="text-sm font-bold text-gray-700">{r.attemptCount}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={cn(
                        "inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full",
                        STATUS_PILL[status] ?? "bg-gray-50 text-gray-600"
                      )}>
                        <span className={cn("w-1.5 h-1.5 rounded-full", STATUS_DOT[status] ?? "bg-gray-400")} />
                        {STATUS_LABEL[status] ?? status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 hidden lg:table-cell">
                      <span className="text-xs text-gray-500">{format(new Date(r.created_at), "dd.MM.yyyy")}</span>
                    </td>
                    {canManage && (
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {r.status === "ready" && (
                            <Button
                              size="sm"
                              className="h-7 px-3 text-xs rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white"
                              disabled={updateStatus.isPending}
                              onClick={() => updateStatus.mutate({ id: r.id, status: "published" })}
                            >
                              <Play className="h-3 w-3 mr-1" />Нашр
                            </Button>
                          )}
                          {r.status === "published" && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-3 text-xs rounded-lg text-amber-600 border-amber-100 hover:bg-amber-50"
                              disabled={updateStatus.isPending}
                              onClick={() => updateStatus.mutate({ id: r.id, status: "draft" })}
                            >
                              <EyeOff className="h-3 w-3 mr-1" />Пинҳон
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 w-7 p-0 rounded-lg text-rose-400 border-rose-100 hover:bg-rose-50"
                            disabled={archive.isPending}
                            onClick={async () => {
                              const ok = await confirmDialog({
                                title: "Архив кардан?",
                                description: "Тест архив карда мешавад ва аз рӯйхат мебарояд.",
                              });
                              if (ok) archive.mutate(r.id);
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-between">
            <p className="text-xs text-gray-400">{filtered.length} тест · Саҳифа {page} / {totalPages}</p>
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
