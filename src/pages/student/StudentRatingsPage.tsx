import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp, Lock, Info } from "lucide-react";
import { cn } from "@/lib/utils";

const scoreAccent = (s: number | null) => {
  if (s === null) return "nx-accent-indigo";
  if (s === -1) return "nx-accent-rose";
  if (s >= 76) return "nx-accent-emerald";
  if (s >= 50) return "nx-accent-amber";
  return "nx-accent-rose";
};

const scoreColor = (s: number | null) => {
  if (s === null || s === undefined) return "hsl(var(--nx-t4))";
  if (s === -1) return "hsl(var(--nx-rose))";
  if (s >= 76) return "hsl(var(--nx-emerald))";
  if (s >= 50) return "hsl(var(--nx-amber))";
  return "hsl(var(--nx-rose))";
};

export default function StudentRatingsPage() {
  const { user } = useAuth();

  const { data: student } = useQuery({
    queryKey: ["student-self-mini3", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("students").select("id").eq("user_id", user!.id).maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  const { data: ratings = [], isLoading } = useQuery({
    queryKey: ["student-ratings-page", student?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("ratings")
        .select(`*, subject:subjects(id, name_tg, code), semester:semesters(type, academic_year:academic_years(name))`)
        .eq("student_id", student!.id)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
    enabled: !!student?.id,
  });

  const bySubject: Record<string, any> = {};
  (ratings as any[]).forEach((r) => {
    const key = r.subject?.id ?? "unknown";
    if (!bySubject[key]) bySubject[key] = { subject: r.subject, semester: r.semester, R1: null, R2: null };
    bySubject[key][r.kind] = r;
  });
  const items = Object.values(bySubject);

  return (
    <div className="space-y-5 max-w-5xl">
      {/* Header */}
      <div className="flex items-center gap-3 nx-fade-up">
        <div className="w-11 h-11 rounded-2xl nx-accent-cyan flex items-center justify-center">
          <TrendingUp className="h-5 w-5" />
        </div>
        <div>
          <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
            Рейтинги ман
          </p>
          <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            Баҳоҳои R1 ва R2 аз омӯзгорон
          </p>
        </div>
      </div>

      {/* Formula info */}
      <div
        className="nx-card p-4 flex items-start gap-3 nx-fade-up"
        style={{ background: "hsl(var(--nx-indigo) / 0.06)", border: "1px solid hsl(var(--nx-indigo) / 0.18)" }}
      >
        <div className="w-7 h-7 rounded-lg flex-shrink-0 flex items-center justify-center" style={{ background: "hsl(var(--nx-indigo) / 0.15)" }}>
          <Info className="h-3.5 w-3.5" style={{ color: "hsl(var(--nx-indigo))" }} />
        </div>
        <div>
          <p className="text-[12px] font-bold mb-1" style={{ color: "hsl(var(--nx-t2))" }}>Чӣ тавр ҳисоб мешавад?</p>
          <p className="text-[11px] leading-relaxed" style={{ color: "hsl(var(--nx-t3))" }}>
            Баҳои нихоӣ = (R1 + R2) / 4 − 1 + Имтиҳон / 2 + 1.
            Барои гузаштан баҳои нихоӣ бояд ≥ 50 бошад.{" "}
            <span className="font-bold" style={{ color: "hsl(var(--nx-rose))" }}>NB</span> — набудани иҷозат ба имтиҳон.
          </p>
        </div>
      </div>

      {/* Cards */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="nx-card p-5 animate-pulse h-36" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="nx-card p-14 flex flex-col items-center justify-center gap-3">
          <TrendingUp className="h-10 w-10 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
          <p className="text-sm font-semibold" style={{ color: "hsl(var(--nx-t2))" }}>Рейтинг нест</p>
          <p className="text-xs text-center" style={{ color: "hsl(var(--nx-t4))" }}>
            Рейтингҳои шумо пас аз баҳогузории омӯзгор нишон дода мешаванд.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {items.map((it: any, i: number) => {
            const r1 = it.R1?.score ?? null;
            const r2 = it.R2?.score ?? null;
            const isNB = r1 === -1 || r2 === -1;
            const sum = (r1 != null && r1 !== -1 ? r1 : 0) + (r2 != null && r2 !== -1 ? r2 : 0);
            const pct = isNB ? 0 : Math.min((sum / 200) * 100, 100);
            const barColor = pct >= 76 ? "hsl(var(--nx-emerald))" : pct >= 50 ? "hsl(var(--nx-amber))" : "hsl(var(--nx-rose))";

            return (
              <div
                key={it.subject?.id ?? i}
                className="nx-card p-5 nx-fade-up"
                style={{ animationDelay: `${i * 60 + 120}ms` }}
              >
                <div className="flex items-start justify-between gap-2 mb-4">
                  <div className="min-w-0">
                    <p className="font-bold text-[13px] truncate" style={{ color: "hsl(var(--nx-t1))" }}>
                      {it.subject?.name_tg}
                    </p>
                    <p className="text-[10px] font-mono mt-0.5" style={{ color: "hsl(var(--nx-t4))" }}>
                      {it.subject?.code}
                    </p>
                  </div>
                  {isNB && <span className="nx-badge nx-badge-rose flex-shrink-0">NB</span>}
                </div>

                <div className="grid grid-cols-2 gap-2 mb-4">
                  {[{ label: "R1", val: r1, locked: it.R1?.is_locked }, { label: "R2", val: r2, locked: it.R2?.is_locked }].map(({ label, val, locked }) => (
                    <div
                      key={label}
                      className="rounded-xl p-3 text-center"
                      style={{ background: "hsl(var(--nx-overlay) / 0.5)", border: "1px solid hsl(var(--nx-line))" }}
                    >
                      <div className="flex items-center justify-center gap-1 text-[9px] font-black uppercase tracking-widest mb-2" style={{ color: "hsl(var(--nx-t4))" }}>
                        {label} {locked && <Lock className="h-2.5 w-2.5" />}
                      </div>
                      <p className="text-2xl font-black" style={{ color: scoreColor(val) }}>
                        {val == null ? "—" : val === -1 ? "NB" : val}
                      </p>
                    </div>
                  ))}
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--nx-t4))" }}>
                      Маҷмӯъ
                    </span>
                    <span className="text-[11px] font-bold" style={{ color: "hsl(var(--nx-t2))" }}>
                      {isNB ? "—" : `${sum} / 200`}
                    </span>
                  </div>
                  <div className="nx-progress-track">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{ width: `${pct}%`, background: barColor, boxShadow: `0 0 8px ${barColor}40` }}
                    />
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
