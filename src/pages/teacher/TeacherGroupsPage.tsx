import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Users, Search, BookOpen, Clock, ChevronRight, GraduationCap, Building2, X,
} from "lucide-react";

// ─── Course palette ───────────────────────────────────────────────────────────

const COURSE_PAL: Record<number, { bg: string; color: string; border: string }> = {
  1: { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)", border: "hsl(160 68% 30% / 0.3)" },
  2: { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)", border: "hsl(217 80% 48% / 0.3)" },
  3: { bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)", border: "hsl(263 76% 52% / 0.3)" },
  4: { bg: "hsl(38  92% 50% / 0.12)", color: "hsl(38  84% 38%)", border: "hsl(38  84% 38% / 0.3)"  },
  5: { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 72% 42%)", border: "hsl(346 72% 42% / 0.3)" },
  6: { bg: "hsl(187 70% 42% / 0.12)", color: "hsl(187 68% 32%)", border: "hsl(187 68% 32% / 0.3)" },
};
const courseA = (c: number) => COURSE_PAL[c] ?? COURSE_PAL[1];

export default function TeacherGroupsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");

  const { data: loads = [], isLoading } = useQuery({
    queryKey: ["teacher-groups-page", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("teacher_loads")
        .select(`
          id, hours_per_week, lecture_hours, seminar_hours, lab_hours,
          subject:subjects(id, name_tg, code),
          group:groups(id, name, course, faculty:faculties(name_tg)),
          semester:semesters(id, type, is_current, academic_year:academic_years(name))
        `)
        .eq("teacher_id", user!.id)
        .is("deleted_at", null);
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return loads;
    return loads.filter((l) =>
      [l.group?.name, l.subject?.name_tg, l.subject?.code, l.group?.faculty?.name_tg]
        .filter(Boolean)
        .some((v: string) => v.toLowerCase().includes(q))
    );
  }, [loads, search]);

  const stats = useMemo(() => {
    const groups = new Set(loads.map((l) => l.group?.id).filter(Boolean));
    const subjects = new Set(loads.map((l) => l.subject?.id).filter(Boolean));
    const totalHours = loads.reduce(
      (acc, l) =>
        acc +
        (Number(l.lecture_hours) || 0) +
        (Number(l.seminar_hours) || 0) +
        (Number(l.lab_hours) || 0),
      0
    );
    return { groups: groups.size, subjects: subjects.size, totalHours, loads: loads.length };
  }, [loads]);

  return (
    <div className="space-y-5 w-full">

      {/* Header */}
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
          Гурӯҳҳои ман
        </h1>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
          Рӯйхати гурӯҳҳо ва фанҳои таъиншуда барои омӯзгор
        </p>
      </div>

      {/* Summary */}
      {!isLoading && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { icon: Users,         label: "Гурӯҳҳо",        value: stats.groups,     color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
            { icon: BookOpen,      label: "Фанҳо",          value: stats.subjects,   color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
            { icon: GraduationCap, label: "Сарборӣ",        value: stats.loads,      color: "hsl(38 84% 38%)",  bg: "hsl(38 92% 50% / 0.12)"  },
            { icon: Clock,         label: "Соатҳои умумӣ",  value: stats.totalHours, color: "hsl(263 76% 52%)", bg: "hsl(263 80% 60% / 0.12)" },
          ].map((s) => (
            <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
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
      )}

      {/* Search */}
      <div className="flex items-center gap-2 p-1.5 rounded-xl max-w-sm"
        style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
          <input type="text" placeholder="Ҷустуҷӯи гурӯҳ ё фан..."
            value={search} onChange={(e) => setSearch(e.target.value)}
            className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none"
            style={{ color: "hsl(var(--foreground))" }} />
        </div>
        {search && (
          <button type="button" onClick={() => setSearch("")}
            className="flex items-center text-[11px] px-2 py-1 rounded-lg hover:bg-[hsl(var(--accent))] transition-colors"
            style={{ color: "hsl(var(--muted-foreground))" }}>
            <X className="h-3 w-3" />
          </button>
        )}
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-20 flex flex-col items-center gap-4">
          <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
            <Users className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          </div>
          <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
            {search ? "Натиҷа ёфт нашуд" : "Сарборӣ нест"}
          </p>
          <p className="text-[13px] -mt-2" style={{ color: "hsl(var(--muted-foreground))" }}>
            {search ? "Калимаи дигар санҷед" : "Ҳанӯз барои шумо гурӯҳ ё фан таъин нашудааст"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {filtered.map((l) => {
            const a = courseA(l.group?.course);
            return (
              <div key={l.id}
                className="group/card relative flex flex-col rounded-2xl overflow-hidden transition-all duration-200 cursor-pointer"
                style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = a.border; e.currentTarget.style.boxShadow = `0 8px 24px ${a.bg}`; e.currentTarget.style.transform = "translateY(-1px)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = "hsl(var(--border))"; e.currentTarget.style.boxShadow = ""; e.currentTarget.style.transform = ""; }}
                onClick={() =>
                  navigate(`/teacher/journal?group=${l.group?.id}&subject=${l.subject?.id}&load=${l.id}`)
                }
              >
                {/* Accent strip */}
                <div style={{ height: "3px", background: a.color }} />

                <div className="flex flex-col gap-3 p-4">
                  {/* Top row */}
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-11 w-11 flex items-center justify-center rounded-xl text-[18px] font-bold flex-shrink-0"
                      style={{ background: a.bg, color: a.color }}>
                      {l.group?.course}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold truncate" style={{ color: "hsl(var(--foreground))" }}>{l.group?.name}</p>
                      <p className="text-[11.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{l.subject?.name_tg}</p>
                    </div>
                  </div>

                  {/* Meta */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {l.group?.faculty?.name_tg && (
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-medium px-2 py-0.5 rounded-lg"
                        style={{ background: "hsl(var(--muted)/0.6)", color: "hsl(var(--muted-foreground))" }}>
                        <Building2 className="h-2.5 w-2.5" />{l.group.faculty.name_tg}
                      </span>
                    )}
                    {l.subject?.code && (
                      <span className="text-[10.5px] font-mono uppercase" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {l.subject.code}
                      </span>
                    )}
                    {l.semester?.is_current && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-lg"
                        style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>
                        Ҷорӣ
                      </span>
                    )}
                  </div>

                  {/* Semester line */}
                  {l.semester && (
                    <p className="text-[10.5px] -mt-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {l.semester.academic_year?.name} · {l.semester.type === "autumn" ? "Тирамоҳ" : l.semester.type === "summer" ? "Тобистон" : "Баҳор"}
                    </p>
                  )}

                  {/* Hours + open hint */}
                  <div className="flex items-center justify-between mt-auto">
                    <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold" style={{ color: a.color }}>
                      <Clock style={{ width: 13, height: 13 }} />{l.hours_per_week} соат/ҳафта
                    </span>
                    <span className="text-[11px] font-semibold flex items-center gap-0.5 opacity-0 group-hover/card:opacity-100 transition-opacity"
                      style={{ color: a.color }}>
                      Журнал <ChevronRight className="h-3 w-3" />
                    </span>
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
