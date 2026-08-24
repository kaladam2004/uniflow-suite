import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TrendingUp, BookOpen, Star, User, Award, ArrowUpRight } from "lucide-react";
import { format } from "date-fns";
import { useParentChildren, childName, childInitials } from "./parentData";

const KIND_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  r1:   { label: "R1",      color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
  r2:   { label: "R2",      color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
  exam: { label: "Имтиҳон", color: "hsl(38 84% 38%)",  bg: "hsl(38 92% 50% / 0.12)"  },
};

function scoreColor(score: number) {
  if (score >= 86) return "hsl(160 68% 30%)";
  if (score >= 71) return "hsl(217 80% 48%)";
  if (score >= 56) return "hsl(38 84% 38%)";
  return "hsl(0 72% 44%)";
}

export default function ParentPerformancePage() {
  const navigate = useNavigate();
  const { children, loading: childrenLoading } = useParentChildren();
  const studentIds = children.map((c) => c.id);
  const [selectedChild, setSelectedChild] = useState<string>("all");

  const { data: ratings = [], isLoading: ratingsLoading } = useQuery({
    queryKey: ["parent-ratings", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("ratings")
        .select("id, student_id, score, kind, created_at, subject:subjects(name_tg)")
        .in("student_id", studentIds)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const isLoading = childrenLoading || (studentIds.length > 0 && ratingsLoading);

  const visibleChildren = selectedChild === "all" ? children : children.filter((c) => c.id === selectedChild);

  const summaryPerStudent = visibleChildren.map((c) => {
    const sRatings = (ratings as any[]).filter((r: any) => r.student_id === c.id);
    const avg = sRatings.length > 0
      ? (sRatings.reduce((acc: number, r: any) => acc + (r.score ?? 0), 0) / sRatings.length)
      : null;
    const max = sRatings.length > 0 ? Math.max(...sRatings.map((r: any) => r.score ?? 0)) : null;
    const min = sRatings.length > 0 ? Math.min(...sRatings.map((r: any) => r.score ?? 0)) : null;
    return {
      id: c.id,
      name: childName(c),
      initials: childInitials(c),
      avg: avg != null ? avg.toFixed(1) : "—",
      max,
      min,
      count: sRatings.length,
    };
  });

  const recentRatings = (selectedChild === "all" ? (ratings as any[]) : (ratings as any[]).filter((r) => r.student_id === selectedChild)).slice(0, 50);

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Натиҷаҳои таҳсил</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Баҳоҳои семестрӣ ва рейтинги фарзанд</p>
        </div>
        {children.length > 1 && (
          <Select value={selectedChild} onValueChange={setSelectedChild}>
            <SelectTrigger className="h-9 w-56 text-[13px] font-semibold" style={{ background: "hsl(var(--card))", borderColor: "hsl(var(--border))" }}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-[13px] font-medium">Ҳамаи фарзандон</SelectItem>
              {children.map((c) => (
                <SelectItem key={c.id} value={c.id} className="text-[13px] font-medium">{childName(c)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}
        </div>
      ) : summaryPerStudent.length === 0 ? (
        <div
          className="flex flex-col items-center justify-center py-24 text-center rounded-2xl"
          style={{ background: "hsl(var(--card))", border: "1px dashed hsl(var(--border))" }}
        >
          <div
            className="h-16 w-16 rounded-full flex items-center justify-center mb-6"
            style={{ background: "hsl(217 91% 60% / 0.12)" }}
          >
            <TrendingUp className="h-8 w-8" style={{ color: "hsl(217 80% 48%)" }} />
          </div>
          <h3 className="text-[16px] font-bold mb-2" style={{ color: "hsl(var(--foreground))" }}>Маълумот мавҷуд нест</h3>
          <p className="text-[13px] max-w-sm" style={{ color: "hsl(var(--muted-foreground))" }}>Баҳоҳои фарзандон ҳанӯз ворид нашудаанд.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {summaryPerStudent.map((s) => (
              <div
                key={s.id}
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/shared/students/${s.id}`)}
                onKeyDown={(e) => { if (e.key === "Enter") navigate(`/shared/students/${s.id}`); }}
                className="rounded-2xl p-5 cursor-pointer transition-colors"
                style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "hsl(var(--card))"; }}
              >
                <div className="flex items-center gap-3 mb-4">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center text-sm font-bold flex-shrink-0"
                    style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}
                  >
                    {s.initials || <User className="h-4 w-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-[14px] font-bold truncate" style={{ color: "hsl(var(--foreground))" }}>{s.name}</h3>
                    <p className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.count} баҳо</p>
                  </div>
                  <span
                    className="inline-flex items-center gap-1 text-[11.5px] font-semibold flex-shrink-0"
                    style={{ color: "hsl(258 76% 50%)" }}
                  >
                    Транскрипт<ArrowUpRight className="h-3 w-3" />
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { icon: Star, label: "Ўртача", value: s.avg, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
                    { icon: Award, label: "Максимал", value: s.max != null ? s.max : "—", color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
                    { icon: BookOpen, label: "Минимал", value: s.min != null ? s.min : "—", color: "hsl(var(--muted-foreground))", bg: "hsl(var(--muted))" },
                  ].map(({ icon: Icon, label, value, color, bg }) => (
                    <div
                      key={label}
                      className="rounded-xl p-3 text-center"
                      style={{ background: bg }}
                    >
                      <Icon className="h-4 w-4 mx-auto mb-1" style={{ color }} />
                      <p className="text-[18px] font-bold" style={{ color }}>{value}</p>
                      <p className="text-[10px] font-semibold uppercase tracking-wider mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {recentRatings.length > 0 && (
            <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-2 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                <TrendingUp className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                <h2 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Баҳоҳои охирин</h2>
              </div>
              <div>
                {recentRatings.map((r: any, i: number) => {
                  const cfg = KIND_CONFIG[r.kind] ?? { label: r.kind, color: "hsl(var(--muted-foreground))", bg: "hsl(var(--muted))" };
                  return (
                    <div
                      key={r.id}
                      className="flex items-center gap-4 px-5 py-3.5"
                      style={{ borderBottom: i < recentRatings.length - 1 ? "1px solid hsl(var(--border))" : "none" }}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>
                          {(r.subject as any)?.name_tg ?? "—"}
                        </p>
                        <p className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                          {childName(children.find((c) => c.id === r.student_id))}
                        </p>
                      </div>
                      <Badge
                        className="font-semibold text-[11px] border-none flex-shrink-0"
                        style={{ background: cfg.bg, color: cfg.color }}
                      >
                        {cfg.label}
                      </Badge>
                      <span className="text-[16px] font-bold w-10 text-right tabular-nums" style={{ color: scoreColor(r.score ?? 0) }}>
                        {r.score ?? "—"}
                      </span>
                      <span className="text-[11.5px] flex-shrink-0 w-20 text-right" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {r.created_at ? format(new Date(r.created_at), "dd.MM.yyyy") : "—"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
