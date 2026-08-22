import { useMemo, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials } from "@/lib/utils";
import {
  Users, GraduationCap, TrendingUp, AlertCircle, Award,
  Search, ExternalLink, X,
} from "lucide-react";

const COURSE_COLOR: Record<number, { bg: string; color: string }> = {
  1: { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  2: { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
  3: { bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)" },
  4: { bg: "hsl(38  92% 50% / 0.12)", color: "hsl(38  84% 38%)"  },
  5: { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 72% 42%)" },
  6: { bg: "hsl(187 70% 42% / 0.12)", color: "hsl(187 68% 32%)" },
};
const STATUS_LABEL: Record<string, { label: string; bg: string; color: string }> = {
  active:         { label: "Фаъол",           bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  graduated:      { label: "Хатм кард",       bg: "hsl(217 91% 60% / 0.1)",  color: "hsl(217 80% 48%)" },
  expelled:       { label: "Хориҷ шуд",       bg: "hsl(0 78% 52% / 0.1)",    color: "hsl(0 72% 44%)"   },
  academic_leave: { label: "Рухсатии акад.",   bg: "hsl(38 92% 50% / 0.1)",   color: "hsl(38 84% 38%)"  },
  transferred:    { label: "Гузаронидашуда",  bg: "hsl(var(--muted))",       color: "hsl(var(--muted-foreground))" },
};

interface StudentRow {
  id: string; user_id: string; course: number; status: string | null;
  student_id_number: string | null; gpa: number | null;
  profile: { first_name: string | null; last_name: string | null; avatar_url: string | null } | null;
  group: { name: string } | null;
}

export default function DeanStudentsPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const base = pathname.split("/")[1];
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id;

  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");

  const { data: students = [], isLoading } = useQuery({
    queryKey: ["dean-students", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select("id, user_id, course, status, student_id_number, gpa, profile:profiles!students_profile_fkey(first_name, last_name, avatar_url), group:groups(name)")
        .eq("faculty_id", facultyId!).is("deleted_at", null)
        .order("course").order("student_id_number").limit(2000);
      if (error) throw error;
      return (data ?? []) as unknown as StudentRow[];
    },
  });

  const courses = useMemo(() => [...new Set(students.map((s) => s.course))].sort(), [students]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const name = `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""}`.toLowerCase();
      const matchesSearch = !q || name.includes(q) || (s.student_id_number ?? "").toLowerCase().includes(q) || (s.group?.name ?? "").toLowerCase().includes(q);
      return matchesSearch && (courseFilter === "all" || s.course === +courseFilter);
    });
  }, [students, search, courseFilter]);

  const stats = useMemo(() => {
    const gpas = students.filter((s) => s.gpa != null).map((s) => Number(s.gpa));
    return {
      total: students.length,
      active: students.filter((s) => s.status === "active").length,
      avgGpa: gpas.length ? (gpas.reduce((a, b) => a + b, 0) / gpas.length).toFixed(2) : "—",
      risk: students.filter((s) => s.gpa != null && s.gpa < 2.5).length,
      excellent: students.filter((s) => s.gpa != null && s.gpa >= 4.5).length,
    };
  }, [students]);

  return (
    <div className="space-y-5 w-full">

      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Донишҷӯёни факултет</h1>
          {!isLoading && <span className="text-[13px] tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>{stats.total} нафар</span>}
        </div>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Мониторинги контингент, вазъи ҳуқуқӣ ва дастовардҳои академӣ</p>
      </div>

      {!isLoading && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { icon: Users, label: "Ҷамъ", value: stats.total, hint: `${stats.active} фаъол` },
            { icon: TrendingUp, label: "GPA миёна", value: stats.avgGpa, hint: "Нишондиҳандаи умумӣ" },
            { icon: AlertCircle, label: "Дар хатар", value: stats.risk, hint: "GPA < 2.5" },
            { icon: Award, label: "Аълочиён", value: stats.excellent, hint: "GPA ≥ 4.5" },
          ].map((s) => (
            <div key={s.label} className="flex flex-col gap-2 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="h-8 w-8 flex items-center justify-center rounded-xl" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                <s.icon style={{ width: 15, height: 15, color: "hsl(258 76% 50%)" }} strokeWidth={2} />
              </div>
              <div>
                <p className="text-[22px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
                <p className="text-[11px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
                <p className="text-[10.5px]" style={{ color: "hsl(258 76% 50%)" }}>{s.hint}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input type="text" placeholder="Ном, рақами донишҷӯӣ ё гурӯҳ..." value={search} onChange={(e) => setSearch(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none" style={{ color: "hsl(var(--foreground))" }} />
          </div>
          {search && (
            <button type="button" onClick={() => setSearch("")} className="flex items-center text-[11px] px-2 py-1 rounded-lg hover:bg-[hsl(var(--accent))] transition-colors" style={{ color: "hsl(var(--muted-foreground))" }}>
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <button type="button" onClick={() => setCourseFilter("all")}
            className="text-[11.5px] font-semibold px-3 py-1.5 rounded-lg transition-colors"
            style={courseFilter === "all" ? { background: "hsl(var(--muted))", color: "hsl(var(--foreground))", border: "1px solid hsl(var(--border))" } : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
            Ҳама
          </button>
          {courses.map((c) => {
            const cc = COURSE_COLOR[c] ?? COURSE_COLOR[1];
            const isOn = courseFilter === String(c);
            return (
              <button key={c} type="button" onClick={() => setCourseFilter(isOn ? "all" : String(c))}
                className="text-[11.5px] font-semibold px-3 py-1.5 rounded-lg transition-colors"
                style={isOn ? { background: cc.bg, color: cc.color, border: `1px solid ${cc.color}44` } : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
                {c}-курс
              </button>
            );
          })}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="py-20 flex flex-col items-center gap-4">
          <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
            <GraduationCap className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          </div>
          <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{search || courseFilter !== "all" ? "Донишҷӯ ёфт нашуд" : "Донишҷӯён мавҷуд нестанд"}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((s) => {
            const name = `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""}`.trim() || "Донишҷӯ";
            const st = STATUS_LABEL[s.status ?? ""] ?? { label: s.status ?? "—", bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };
            const cc = COURSE_COLOR[s.course] ?? COURSE_COLOR[1];
            return (
              <div key={s.id}
                className="group flex items-center gap-3.5 px-4 py-3 rounded-2xl cursor-pointer transition-colors"
                style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                onClick={() => navigate(`/${base}/students/${s.user_id}`)}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = "hsl(258 76% 50% / 0.3)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = "hsl(var(--border))"; }}>
                <Avatar className="h-9 w-9 rounded-xl flex-shrink-0">
                  {s.profile?.avatar_url && <AvatarImage src={s.profile.avatar_url} className="object-cover" />}
                  <AvatarFallback className="rounded-xl text-[11px] font-bold" style={{ background: cc.bg, color: cc.color }}>{initials(s.profile?.last_name ?? null, s.profile?.first_name ?? null)}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold leading-tight truncate" style={{ color: "hsl(var(--foreground))" }}>{name}</p>
                  <p className="text-[11.5px] mt-0.5 flex items-center gap-2 truncate" style={{ color: "hsl(var(--muted-foreground))" }}>
                    <span className="font-mono text-[10.5px]">{s.student_id_number ?? "—"}</span>
                    {s.group?.name && <span className="opacity-70">· {s.group.name}</span>}
                  </p>
                </div>
                {s.gpa != null && (
                  <span className="text-[12px] font-bold tabular-nums flex-shrink-0" style={{ color: s.gpa >= 4.5 ? "hsl(160 68% 30%)" : s.gpa < 2.5 ? "hsl(0 72% 44%)" : cc.color }}>
                    {Number(s.gpa).toFixed(2)}
                  </span>
                )}
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md" style={{ background: cc.bg, color: cc.color }}>{s.course}-к</span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: st.bg, color: st.color }}>{st.label}</span>
                </div>
                <ExternalLink className="h-3.5 w-3.5 opacity-0 group-hover:opacity-60 transition-opacity flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
