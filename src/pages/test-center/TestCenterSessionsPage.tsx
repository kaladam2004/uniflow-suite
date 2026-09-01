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

type QuizStatus = "draft" | "generating" | "ready" | "published" | "archived" | "failed";

const STATUS_LABEL: Record<QuizStatus, string> = {
  draft:      "Дастнавис",
  generating: "Тавлид...",
  ready:      "Тайёр",
  published:  "Нашр",
  archived:   "Архив",
  failed:     "Хато",
};

const STATUS_PILL: Record<QuizStatus, string> = {
  draft:      "hsl(215 14% 45% / 0.12)",
  generating: "hsl(217 91% 60% / 0.12)",
  ready:      "hsl(38 92% 50% / 0.12)",
  published:  "hsl(160 84% 39% / 0.12)",
  archived:   "hsl(215 14% 45% / 0.1)",
  failed:     "hsl(0 84% 60% / 0.12)",
};

const STATUS_TEXT: Record<QuizStatus, string> = {
  draft:      "hsl(215 14% 40%)",
  generating: "hsl(217 80% 48%)",
  ready:      "hsl(38 84% 38%)",
  published:  "hsl(160 68% 30%)",
  archived:   "hsl(215 14% 40%)",
  failed:     "hsl(0 72% 44%)",
};

const FILTER_TABS = [
  { value: "all",       label: "Ҳама" },
  { value: "draft",     label: "Дастнавис" },
  { value: "ready",     label: "Тайёр" },
  { value: "published", label: "Нашр" },
  { value: "archived",  label: "Архив" },
  { value: "failed",    label: "Хато" },
];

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
      const { error } = await supabase.from("quiz_sets").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tc-sessions"] });
      toast.success("Тест ҳазф шуд");
    },
    onError: (e: any) => toast.error(e.message || "Хатогӣ"),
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
    <div className="space-y-5 w-full">

      {/* Header */}
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Сесияҳои тестӣ</h1>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Идоракунии тестҳо ва сесияҳо</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Ҳамаи тестҳо"     value={stats.total}     icon={ClipboardList} color="hsl(258 76% 50%)" bg="hsl(258 83% 58% / 0.12)" />
        <StatCard label="Нашршуда"          value={stats.published} icon={CheckCircle}   color="hsl(160 68% 30%)" bg="hsl(160 70% 36% / 0.12)" />
        <StatCard label="Дастнавис"         value={stats.draft}     icon={FileEdit}      color="hsl(38 84% 38%)"  bg="hsl(38 92% 50% / 0.12)" />
        <StatCard label="Умумии кӯшишҳо"    value={stats.attempts}  icon={RefreshCw}     color="hsl(217 80% 48%)" bg="hsl(217 91% 60% / 0.12)" />
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-1.5">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => { setStatusFilter(tab.value); setPage(1); }}
              className="text-[11.5px] font-semibold px-3 py-1.5 rounded-lg transition-colors"
              style={statusFilter === tab.value
                ? { background: "hsl(var(--muted))", color: "hsl(var(--foreground))", border: "1px solid hsl(var(--border))" }
                : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 p-1.5 rounded-xl max-w-xs"
          style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input
              type="text"
              placeholder="Номи тестро ёбед..."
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
            <p className="text-[13px] mt-3" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</p>
          </div>
        ) : pagedRows.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <ClipboardList className="h-10 w-10" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Тест ёфт нашуд</p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr style={{ borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--muted)/0.4)" }}>
                <th className="text-left px-5 py-3 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Номи тест</th>
                <th className="text-left px-4 py-3 text-[10.5px] font-semibold uppercase tracking-wide hidden md:table-cell" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот</th>
                <th className="text-center px-4 py-3 text-[10.5px] font-semibold uppercase tracking-wide hidden sm:table-cell" style={{ color: "hsl(var(--muted-foreground))" }}>Саволҳо</th>
                <th className="text-center px-4 py-3 text-[10.5px] font-semibold uppercase tracking-wide hidden sm:table-cell" style={{ color: "hsl(var(--muted-foreground))" }}>Кӯшишҳо</th>
                <th className="text-left px-4 py-3 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳолат</th>
                <th className="text-left px-4 py-3 text-[10.5px] font-semibold uppercase tracking-wide hidden lg:table-cell" style={{ color: "hsl(var(--muted-foreground))" }}>Сана</th>
                {canManage && <th className="text-right px-5 py-3 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Амал</th>}
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
              {pagedRows.map((r: any) => {
                const status = r.status as QuizStatus;
                return (
                  <tr key={r.id} className="transition-colors hover:bg-[hsl(var(--accent)/0.4)]">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                          <ClipboardList className="h-4 w-4" style={{ color: "hsl(258 76% 50%)" }} />
                        </div>
                        <div>
                          <p className="text-[13px] font-semibold line-clamp-1" style={{ color: "hsl(var(--foreground))" }}>{r.title}</p>
                          <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                            {r.passing_score ?? 60}% — гузаштан учун
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 hidden md:table-cell">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                          <Timer className="h-3 w-3" />{r.time_limit_min ?? "—"} дақ
                        </span>
                        {r.difficulty && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full font-medium" style={{
                            background: r.difficulty === "easy" ? "hsl(160 84% 39% / 0.12)" : r.difficulty === "hard" ? "hsl(0 84% 60% / 0.12)" : "hsl(38 92% 50% / 0.12)",
                            color: r.difficulty === "easy" ? "hsl(160 68% 30%)" : r.difficulty === "hard" ? "hsl(0 72% 44%)" : "hsl(38 84% 38%)",
                          }}>
                            {r.difficulty === "easy" ? "Осон" : r.difficulty === "hard" ? "Душвор" : "Миёна"}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-center hidden sm:table-cell">
                      <div className="flex items-center justify-center gap-1">
                        <HelpCircle className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                        <span className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{r.total_questions ?? 0}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-center hidden sm:table-cell">
                      <div className="flex items-center justify-center gap-1">
                        <RefreshCw className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                        <span className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{r.attemptCount}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className="inline-flex items-center gap-1.5 text-[10.5px] font-bold px-2.5 py-1 rounded-full"
                        style={{ background: STATUS_PILL[status] ?? "hsl(var(--muted))", color: STATUS_TEXT[status] ?? "hsl(var(--muted-foreground))" }}
                      >
                        <span className="w-1.5 h-1.5 rounded-full" style={{ background: STATUS_TEXT[status] ?? "hsl(var(--muted-foreground))" }} />
                        {STATUS_LABEL[status] ?? status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 hidden lg:table-cell">
                      <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{format(new Date(r.created_at), "dd.MM.yyyy")}</span>
                    </td>
                    {canManage && (
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {r.status === "ready" && (
                            <Button
                              size="sm"
                              className="h-7 px-3 text-[11px] rounded-lg text-white border-0"
                              style={{ background: "hsl(160 84% 39%)" }}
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
                              className="h-7 px-3 text-[11px] rounded-lg"
                              style={{ color: "hsl(38 84% 38%)", borderColor: "hsl(38 92% 50% / 0.25)" }}
                              disabled={updateStatus.isPending}
                              onClick={() => updateStatus.mutate({ id: r.id, status: "draft" })}
                            >
                              <EyeOff className="h-3 w-3 mr-1" />Пинҳон
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 w-7 p-0 rounded-lg"
                            style={{ color: "hsl(0 72% 44%)", borderColor: "hsl(0 78% 52% / 0.25)" }}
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
          <div className="px-5 py-3.5 flex items-center justify-between" style={{ borderTop: "1px solid hsl(var(--border))" }}>
            <p className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{filtered.length} тест · Саҳифа {page} / {totalPages}</p>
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
