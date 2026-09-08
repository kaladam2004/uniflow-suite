import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp, Lock, Info, BookOpen, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";
import { useState } from "react";

const scoreColor = (s: number | null) => {
  if (s === null || s === undefined) return "hsl(var(--nx-t4))";
  if (s === -1) return "hsl(var(--nx-rose))";
  if (s >= 76) return "hsl(var(--nx-emerald))";
  if (s >= 50) return "hsl(var(--nx-amber))";
  return "hsl(var(--nx-rose))";
};

const SEMESTER_TYPE_TG: Record<string, string> = { autumn: "Тирамоҳ", spring: "Баҳор", summer: "Тобистон" };

export default function StudentRatingsPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [tab, setTab] = useState<"current" | "all">("all");

  const { data: student } = useQuery({
    queryKey: ["student-self-mini3", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("students").select("id").eq("user_id", user!.id).maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  const { data: currentSemester } = useQuery({
    queryKey: ["student-ratings-semester"],
    queryFn: async () => (await supabase.from("semesters").select("id").eq("is_current", true).maybeSingle()).data,
  });
  const currentSemesterId = currentSemester?.id;

  const { data: ratings = [], isLoading } = useQuery({
    queryKey: ["student-ratings-page", student?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("ratings")
        .select(`*, subject:subjects(id, name_tg, code), semester:semesters(id, type, is_current, academic_year:academic_years(name))`)
        .eq("student_id", student!.id)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
    enabled: !!student?.id,
  });

  // ratings.semester_id is part of a UNIQUE(student_id, subject_id, semester_id, kind)
  // constraint — grouping by subject alone silently merges R1/R2 from different
  // semesters into one card whenever a subject was retaken. Group by subject+semester
  // instead, so history stays intact and each card is scoped to one real semester.
  const bySubjectSemester: Record<string, any> = {};
  (ratings as any[]).forEach((r) => {
    const key = `${r.subject?.id ?? "unknown"}|${r.semester_id}`;
    if (!bySubjectSemester[key]) bySubjectSemester[key] = { subject: r.subject, semester: r.semester, semester_id: r.semester_id, R1: null, R2: null };
    bySubjectSemester[key][r.kind] = r;
  });
  const allItems = Object.values(bySubjectSemester);
  const items = tab === "current" ? allItems.filter((it: any) => it.semester_id === currentSemesterId) : allItems;

  const gradedItems = items.filter((it: any) => it.R1?.score != null || it.R2?.score != null);
  const nbCount = gradedItems.filter((it: any) => it.R1?.score === -1 || it.R2?.score === -1).length;
  const scoredSums = gradedItems
    .filter((it: any) => it.R1?.score != null && it.R2?.score != null && it.R1.score !== -1 && it.R2.score !== -1)
    .map((it: any) => it.R1.score + it.R2.score);
  const avgTotal = scoredSums.length ? Math.round(scoredSums.reduce((s: number, v: number) => s + v, 0) / scoredSums.length) : null;

  return (
    <div className="space-y-5 max-w-5xl">
      {/* Header */}
      <div className="flex items-center gap-3 nx-fade-up">
        <div className="w-11 h-11 rounded-2xl nx-accent-cyan flex items-center justify-center">
          <TrendingUp className="h-5 w-5" />
        </div>
        <div>
          <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
            {t('studentRatings.title')}
          </p>
          <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            {t('studentRatings.subtitle')}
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
          <p className="text-[12px] font-bold mb-1" style={{ color: "hsl(var(--nx-t2))" }}>{t('studentRatings.howCalc')}</p>
          <p className="text-[11px] leading-relaxed" style={{ color: "hsl(var(--nx-t3))" }}>
            {t('studentRatings.formula')}
          </p>
        </div>
      </div>

      {/* Semester tabs */}
      <div
        className="flex gap-1 p-1 rounded-xl nx-fade-up w-fit"
        style={{ background: "hsl(var(--nx-overlay) / 0.6)", border: "1px solid hsl(var(--nx-line))" }}
      >
        {(["all", "current"] as const).map((tabKey) => (
          <button
            key={tabKey}
            onClick={() => setTab(tabKey)}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-lg text-[12px] font-bold transition-all duration-200",
              tab === tabKey ? "text-white" : "text-[hsl(var(--nx-t3))] hover:text-[hsl(var(--nx-t2))]"
            )}
            style={tab === tabKey ? { background: "var(--gradient-primary)", boxShadow: "0 2px 10px hsl(262 83% 58% / 0.3)" } : {}}
          >
            {tabKey === "all" ? t('studentRatings.allTab') : t('studentRatings.currentTab')}
          </button>
        ))}
      </div>

      {/* Stats */}
      {items.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="nx-card nx-stat p-5 nx-fade-up">
            <div className="nx-stat-icon nx-accent-cyan mb-2"><BookOpen className="h-4 w-4" /></div>
            <div className="nx-stat-value mb-1">{items.length}</div>
            <div className="nx-stat-label">{t('studentRatings.statSubjects')}</div>
          </div>
          <div className="nx-card nx-stat p-5 nx-fade-up" style={{ animationDelay: "60ms" }}>
            <div className="nx-stat-icon nx-accent-indigo mb-2"><TrendingUp className="h-4 w-4" /></div>
            <div className="nx-stat-value mb-1">{avgTotal != null ? `${avgTotal}/200` : "—"}</div>
            <div className="nx-stat-label">{t('studentRatings.statAvg')}</div>
          </div>
          <div className="nx-card nx-stat p-5 nx-fade-up" style={{ animationDelay: "120ms" }}>
            <div className="nx-stat-icon nx-accent-rose mb-2"><ShieldAlert className="h-4 w-4" /></div>
            <div className="nx-stat-value mb-1">{nbCount}</div>
            <div className="nx-stat-label">{t('studentRatings.statNb')}</div>
          </div>
        </div>
      )}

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
          <p className="text-sm font-semibold" style={{ color: "hsl(var(--nx-t2))" }}>{t('studentRatings.empty')}</p>
          <p className="text-xs text-center" style={{ color: "hsl(var(--nx-t4))" }}>
            {tab === "current" ? t('studentRatings.emptyCurrentDesc') : t('studentRatings.emptyDesc')}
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

            const semLabel = it.semester
              ? `${SEMESTER_TYPE_TG[it.semester.type] ?? it.semester.type} ${it.semester.academic_year?.name ?? ""}`.trim()
              : null;

            return (
              <div
                key={`${it.subject?.id ?? i}|${it.semester_id ?? i}`}
                className="nx-card p-5 nx-fade-up"
                style={{ animationDelay: `${i * 60 + 120}ms` }}
              >
                <div className="flex items-start justify-between gap-2 mb-4">
                  <div className="min-w-0">
                    <p className="font-bold text-[13px] truncate" style={{ color: "hsl(var(--nx-t1))" }}>
                      {it.subject?.name_tg}
                    </p>
                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                      <p className="text-[10px] font-mono" style={{ color: "hsl(var(--nx-t4))" }}>
                        {it.subject?.code}
                      </p>
                      {semLabel && (
                        <span
                          className={cn("nx-badge", it.semester?.is_current ? "nx-badge-emerald" : "nx-badge-indigo")}
                          style={{ padding: "1px 7px", fontSize: "9px" }}
                        >
                          {semLabel}
                        </span>
                      )}
                    </div>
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
                      {t('studentRatings.total')}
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
