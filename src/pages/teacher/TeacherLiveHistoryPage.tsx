import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowLeft, Radio, Users, Trophy, Clock, ArrowUpRight, History,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

const STATUS_LABEL: Record<string, { label: string; color: string; bg: string }> = {
  waiting:  { label: "Мунтазир",   color: "hsl(38 84% 38%)",  bg: "hsl(38 92% 50% / 0.12)" },
  question: { label: "Дар ҳоли иҷро", color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
  results:  { label: "Дар ҳоли иҷро", color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
  finished: { label: "Хотимаёфта",  color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
};

export default function TeacherLiveHistoryPage() {
  const { user } = useAuth();
  const location = useLocation();
  const basePath = location.pathname.startsWith("/test-center") ? "/test-center" : "/teacher";

  const { data: sessions, isLoading } = useQuery({
    queryKey: ["teacher-live-history", user?.id],
    queryFn: async () => {
      const { data: sess, error } = await (supabase as any)
        .from("live_sessions")
        .select("id, quiz_set_id, session_code, status, total_questions, created_at, finished_at, quiz_sets(title)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      const list = sess ?? [];
      if (!list.length) return [];

      const { data: parts } = await (supabase as any)
        .from("live_session_participants")
        .select("session_id, score")
        .in("session_id", list.map((s: any) => s.id));

      const bySession = new Map<string, number[]>();
      for (const p of parts ?? []) {
        const arr = bySession.get(p.session_id) ?? [];
        arr.push(p.score ?? 0);
        bySession.set(p.session_id, arr);
      }

      return list.map((s: any) => {
        const scores = bySession.get(s.id) ?? [];
        return {
          ...s,
          participantCount: scores.length,
          topScore: scores.length ? Math.max(...scores) : 0,
        };
      });
    },
    enabled: !!user,
  });

  return (
    <div className="space-y-5 w-full">
      <Link
        to={`${basePath}/quizzes`}
        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium rounded-xl px-2 py-1 -ml-2 transition-colors hover:bg-[hsl(var(--accent))]"
        style={{ color: "hsl(var(--muted-foreground))" }}
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Бозгашт ба тестҳо
      </Link>

      <div className="flex items-center gap-3">
        <div className="h-11 w-11 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(0 84% 55% / 0.1)" }}>
          <History className="h-5 w-5" style={{ color: "hsl(0 84% 45%)" }} />
        </div>
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Таърихи дарсҳои зинда</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳамаи дарсҳои зиндае, ки шумо гузаронидаед</p>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}
        </div>
      ) : !sessions?.length ? (
        <div className="py-20 flex flex-col items-center gap-4">
          <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
            <Radio className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          </div>
          <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Шумо ҳанӯз дарси зинда нагузаронидаед</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {sessions.map((s: any) => {
            const sv = STATUS_LABEL[s.status] ?? STATUS_LABEL.finished;
            return (
              <Link
                key={s.id}
                to={`${basePath}/quizzes/${s.quiz_set_id}/live/${s.id}`}
                className="flex items-center justify-between gap-4 p-4 rounded-2xl flex-wrap transition-colors"
                style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <p className="font-bold text-[14px] truncate" style={{ color: "hsl(var(--foreground))" }}>{s.quiz_sets?.title ?? "—"}</p>
                    <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-lg flex-shrink-0" style={{ background: sv.bg, color: sv.color }}>{sv.label}</span>
                  </div>
                  <div className="flex items-center gap-3 flex-wrap text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                    <span className="inline-flex items-center gap-1 font-mono font-bold" style={{ color: "hsl(0 84% 45%)" }}>
                      <Radio className="h-3 w-3" />{s.session_code}
                    </span>
                    <span className="inline-flex items-center gap-1"><Users className="h-3 w-3" />{s.participantCount} донишҷӯ</span>
                    <span className="inline-flex items-center gap-1"><Trophy className="h-3 w-3" />{s.topScore} балл</span>
                    <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{formatDistanceToNow(new Date(s.created_at), { addSuffix: true })}</span>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-[11.5px] font-bold flex-shrink-0" style={{ color: "hsl(var(--primary))" }}>
                  <ArrowUpRight className="h-3.5 w-3.5" /> Дидан
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
