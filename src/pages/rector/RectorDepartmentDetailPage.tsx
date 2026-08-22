import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft, GraduationCap, Hash, ChevronRight, Users, BookOpen,
  RefreshCw, Search, ExternalLink, FlaskConical, TrendingUp, Award, Target,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { initials } from "@/lib/utils";
import type { Database } from "@/integrations/supabase/types";
import { useTeacherPerformanceMatrix } from "@/hooks/useTeacherPerformanceMatrix";
import { useDepartmentDetail } from "@/hooks/useDepartmentDetail";

type AppRole = Database["public"]["Enums"]["app_role"];

const PALETTE = [
  { bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)", border: "hsl(263 76% 52% / 0.3)" },
  { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)", border: "hsl(217 80% 48% / 0.3)" },
  { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)", border: "hsl(160 68% 30% / 0.3)" },
  { bg: "hsl(38  92% 50% / 0.12)", color: "hsl(38  84% 38%)", border: "hsl(38  84% 38% / 0.3)"  },
  { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 72% 42%)", border: "hsl(346 72% 42% / 0.3)" },
];

const ROLE_LABEL: Partial<Record<AppRole, string>> = {
  teacher:            "Устод",
  head_of_department: "Мудири кафедра",
};
const ROLE_BG: Partial<Record<AppRole, { bg: string; color: string }>> = {
  teacher:            { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
  head_of_department: { bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)" },
};

export default function RectorDepartmentDetailPage() {
  const { id }   = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { dept, faculty, staff, subjects, loading, deptIdx, notFound, reload: load } = useDepartmentDetail(id);
  const [staffSearch,   setStaffSearch]   = useState("");
  const [subjectSearch, setSubjectSearch] = useState("");

  const a = PALETTE[deptIdx % PALETTE.length];

  useEffect(() => { if (notFound) navigate("/rector/faculties"); }, [notFound, navigate]);

  const filteredStaff = staff.filter(s => `${s.last_name ?? ""} ${s.first_name ?? ""} ${s.email ?? ""}`.toLowerCase().includes(staffSearch.toLowerCase()));
  const filteredSubjects = subjects.filter(s => `${s.name_tg} ${s.name_ru} ${s.code}`.toLowerCase().includes(subjectSearch.toLowerCase()));
  const teachers = staff.filter(s => s.role === "teacher");
  const hods     = staff.filter(s => s.role === "head_of_department");

  const { rows: perfRows, stats: perfStats, isLoading: perfLoading } = useTeacherPerformanceMatrix(id ?? null);

  if (loading) {
    return (
      <div className="space-y-5 w-full">
        <Skeleton className="h-9 w-48 rounded-xl" />
        <Skeleton className="h-36 rounded-2xl" />
        <div className="grid grid-cols-3 gap-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  if (!dept) return null;

  return (
    <div className="space-y-5 w-full">

      <div className="flex items-center gap-2 flex-wrap text-[12.5px]">
        <button type="button" onClick={() => navigate("/rector/faculties")}
          className="px-3 py-1.5 rounded-xl hover:bg-[hsl(var(--accent))] transition-colors" style={{ color: "hsl(var(--muted-foreground))" }}>
          <ArrowLeft className="h-4 w-4 inline mr-1" />Факултетҳо
        </button>
        {faculty && (
          <>
            <ChevronRight className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            <button type="button" onClick={() => navigate(`/rector/faculties/${dept.faculty_id}`)}
              className="px-2 py-1 rounded-lg hover:bg-[hsl(var(--accent))] font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>
              {faculty.name_tg}
            </button>
          </>
        )}
        <ChevronRight className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
        <span className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>{dept.name_tg}</span>
      </div>

      <div className="flex items-start justify-between gap-5 p-6 rounded-2xl flex-wrap"
        style={{ background: "hsl(var(--card))", border: `1px solid ${a.border}`, boxShadow: `0 2px 20px ${a.bg}` }}>
        <div className="flex items-start gap-4">
          <div className="h-14 w-14 flex items-center justify-center rounded-2xl text-[15px] font-bold flex-shrink-0" style={{ background: a.bg, color: a.color }}>
            {dept.code.slice(0, 3).toUpperCase()}
          </div>
          <div>
            <h1 className="text-[20px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{dept.name_tg}</h1>
            <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{dept.name_ru}</p>
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: a.bg, color: a.color }}>
                <Hash className="h-2.5 w-2.5" />{dept.code}
              </span>
              {faculty && (
                <button type="button" onClick={() => navigate(`/rector/faculties/${dept.faculty_id}`)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-lg hover:opacity-80 transition-opacity"
                  style={{ background: "hsl(var(--muted)/0.8)", color: "hsl(var(--muted-foreground))" }}>
                  <GraduationCap className="h-2.5 w-2.5" />{faculty.name_tg}<ExternalLink className="h-2.5 w-2.5 ml-0.5" />
                </button>
              )}
              {dept.description && (
                <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>· {dept.description}</span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <Button size="sm" variant="outline" onClick={() => void load()} className="h-9 w-9 rounded-xl p-0">
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { icon: BookOpen,     label: "Устодон", value: teachers.length, hint: "Таъин шуда" },
          { icon: Users,        label: "Мудирон", value: hods.length,     hint: "Мудири кафедра" },
          { icon: FlaskConical, label: "Фанҳо",   value: subjects.length, hint: "Дар барнома" },
        ].map(s => (
          <div key={s.label} className="flex flex-col gap-2 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-8 w-8 flex items-center justify-center rounded-xl" style={{ background: a.bg }}>
              <s.icon style={{ width: 15, height: 15, color: a.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[24px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
              <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
              <p className="text-[10.5px]" style={{ color: a.color }}>{s.hint}</p>
            </div>
          </div>
        ))}
      </div>

      <Tabs defaultValue="staff">
        <TabsList className="h-auto p-1.5 gap-1 rounded-xl w-full justify-start" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <TabsTrigger value="staff" className="flex items-center gap-2 px-4 py-2 rounded-lg text-[12.5px] font-semibold data-[state=active]:shadow-sm">
            Кормандон<span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: a.bg, color: a.color }}>{staff.length}</span>
          </TabsTrigger>
          <TabsTrigger value="subjects" className="flex items-center gap-2 px-4 py-2 rounded-lg text-[12.5px] font-semibold data-[state=active]:shadow-sm">
            Фанҳо<span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: a.bg, color: a.color }}>{subjects.length}</span>
          </TabsTrigger>
          <TabsTrigger value="activity" className="flex items-center gap-2 px-4 py-2 rounded-lg text-[12.5px] font-semibold data-[state=active]:shadow-sm">
            Фаъолият<span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: a.bg, color: a.color }}>{perfStats.teacherCount}</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="staff" className="mt-5 space-y-4">
          <div className="flex items-center gap-2 p-1.5 rounded-xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
              <input type="text" placeholder="Ҷустуҷӯи корманд..." value={staffSearch} onChange={e => setStaffSearch(e.target.value)}
                className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none" style={{ color: "hsl(var(--foreground))" }} />
            </div>
          </div>
          {filteredStaff.length === 0 ? (
            <div className="py-14 flex flex-col items-center gap-3">
              <div className="h-14 w-14 rounded-2xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
                <BookOpen className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
              </div>
              <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                {staffSearch ? "Корманд ёфт нашуд" : "Кормандон таъин нашудаанд"}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredStaff.map(m => {
                const name = `${m.last_name ?? ""} ${m.first_name ?? ""}`.trim() || m.email || "Корбар";
                const rl   = ROLE_BG[m.role] ?? { bg: a.bg, color: a.color };
                return (
                  <div key={m.role_id}
                    className="group flex items-center gap-3.5 px-4 py-3 rounded-2xl cursor-pointer transition-colors"
                    style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                    onClick={() => navigate(`/rector/staff/${m.user_id}`)}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = `${a.color}44`; }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = "hsl(var(--border))"; }}>
                    <Avatar className="h-9 w-9 rounded-xl flex-shrink-0">
                      <AvatarFallback className="rounded-xl text-[11px] font-bold" style={{ background: rl.bg, color: rl.color }}>
                        {initials(m.last_name, m.first_name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{name}</p>
                      <p className="text-[11.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{m.email ?? "—"}</p>
                    </div>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg flex-shrink-0" style={{ background: rl.bg, color: rl.color }}>
                      {ROLE_LABEL[m.role] ?? m.role}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-0 group-hover:opacity-60 transition-opacity flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="subjects" className="mt-5 space-y-4">
          <div className="flex items-center gap-2 p-1.5 rounded-xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
              <input type="text" placeholder="Ҷустуҷӯи фан..." value={subjectSearch} onChange={e => setSubjectSearch(e.target.value)}
                className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none" style={{ color: "hsl(var(--foreground))" }} />
            </div>
          </div>
          {filteredSubjects.length === 0 ? (
            <div className="py-14 flex flex-col items-center gap-3">
              <div className="h-14 w-14 rounded-2xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
                <FlaskConical className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
              </div>
              <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                {subjectSearch ? "Фан ёфт нашуд" : "Фанҳо мавҷуд нестанд"}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredSubjects.map(sub => (
                <div key={sub.id} className="flex items-center gap-3.5 px-4 py-3 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                  <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: a.bg }}>
                    <FlaskConical style={{ width: 15, height: 15, color: a.color }} strokeWidth={2} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{sub.name_tg}</p>
                    <p className="text-[11.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{sub.description ?? sub.name_ru}</p>
                  </div>
                  <span className="text-[11px] font-semibold font-mono px-2 py-0.5 rounded-lg flex-shrink-0" style={{ background: a.bg, color: a.color }}>{sub.code}</span>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="activity" className="mt-5 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            {[
              { icon: Award,  label: "Сифати миёна", value: `${Math.round(perfStats.overallAvg)}%` },
              { icon: Target, label: "Фоизи қабул",   value: `${Math.round(perfStats.overallPass)}%` },
              { icon: TrendingUp, label: "Баҳоҳо",    value: perfStats.totalGrades },
            ].map(s => (
              <div key={s.label} className="flex flex-col gap-2 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="h-8 w-8 flex items-center justify-center rounded-xl" style={{ background: a.bg }}>
                  <s.icon style={{ width: 15, height: 15, color: a.color }} strokeWidth={2} />
                </div>
                <div>
                  <p className="text-[20px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{perfLoading ? "—" : s.value}</p>
                  <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
                </div>
              </div>
            ))}
          </div>
          {perfLoading ? (
            <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-2xl" />)}</div>
          ) : perfRows.length === 0 ? (
            <div className="py-14 flex flex-col items-center gap-3">
              <div className="h-14 w-14 rounded-2xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
                <TrendingUp className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
              </div>
              <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Маълумоти фаъолият мавҷуд нест</p>
            </div>
          ) : (
            <div className="space-y-2">
              {perfRows.map(r => (
                <div key={r.user_id} className="flex items-center gap-3.5 px-4 py-3 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                  <Avatar className="h-9 w-9 rounded-xl flex-shrink-0">
                    <AvatarFallback className="rounded-xl text-[11px] font-bold" style={{ background: a.bg, color: a.color }}>
                      {initials(r.profile?.last_name ?? null, r.profile?.first_name ?? null)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{r.name || "—"}</p>
                    <p className="text-[11.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{r.position ?? "—"}</p>
                  </div>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded-lg flex-shrink-0" style={{ background: "hsl(var(--muted)/0.8)", color: "hsl(var(--muted-foreground))" }}>{r.total} баҳо</span>
                  <span className="text-[12px] font-bold tabular-nums flex-shrink-0 w-10 text-right" style={{ color: "hsl(var(--foreground))" }}>{r.total ? r.avg : "—"}</span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg flex-shrink-0 w-14 text-center"
                    style={{ background: r.passRate >= 80 ? "hsl(160 70% 36% / 0.12)" : r.passRate >= 60 ? "hsl(38 92% 50% / 0.12)" : "hsl(0 78% 52% / 0.1)",
                             color: r.passRate >= 80 ? "hsl(160 68% 30%)" : r.passRate >= 60 ? "hsl(38 84% 38%)" : "hsl(0 72% 44%)" }}>
                    {r.total ? `${r.passRate}%` : "—"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
