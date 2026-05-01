import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { Users, GraduationCap, UserCheck, UserX, Search } from "lucide-react";
import { Input } from "@/components/ui/input";

const FORM_LABEL: Record<string, string> = {
  full_time: "Рӯзона", part_time: "Ғоибона", evening: "Шабона",
};
const FUNDING_LABEL: Record<string, string> = {
  budget: "Буҷетӣ", contract: "Шартномавӣ", grant: "Грантӣ",
};
const LEVEL_LABEL: Record<string, string> = {
  bachelor: "Бакалавр", master: "Магистр", phd: "Аспирант", specialist: "Мутахассис",
};
const STATUS_LABEL: Record<string, { label: string; tone: "success" | "danger" | "warn" | "neutral" }> = {
  active: { label: "Фаъол", tone: "success" },
  expelled: { label: "Хориҷ", tone: "danger" },
  academic_leave: { label: "Рухсатии акад.", tone: "warn" },
  graduated: { label: "Хатмкарда", tone: "neutral" },
  transferred: { label: "Гузаронидашуда", tone: "neutral" },
};

export default function DeanStudentsPage() {
  const navigate = useNavigate();
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;
  const [filterCourse, setFilterCourse] = useState<string>("all");
  const [search, setSearch] = useState("");

  const { data: students = [], isLoading } = useQuery({
    queryKey: ["dean-students", facultyId, filterCourse],
    enabled: !!facultyId,
    queryFn: async () => {
      let q = supabase
        .from("students")
        .select(`
          id, user_id, course, study_form, funding_type, status, student_id_number,
          education_level, admission_year, specialty, gpa, total_credits_earned,
          profile:profiles!students_profile_fkey(first_name, last_name, middle_name, avatar_url),
          group:groups(name)
        `)
        .eq("faculty_id", facultyId!)
        .is("deleted_at", null)
        .order("course")
        .order("group_id");
      if (filterCourse !== "all") q = q.eq("course", Number(filterCourse));
      const { data, error } = await q.limit(1000);
      if (error) throw error;
      return data as any[];
    },
  });

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    if (!s) return students;
    return students.filter((r: any) => {
      const name = `${r.profile?.last_name ?? ""} ${r.profile?.first_name ?? ""}`.toLowerCase();
      return (
        name.includes(s) ||
        (r.student_id_number ?? "").toLowerCase().includes(s) ||
        (r.group?.name ?? "").toLowerCase().includes(s)
      );
    });
  }, [students, search]);

  const stats = useMemo(() => ({
    total: students.length,
    active: students.filter((s: any) => s.status === "active").length,
    risk: students.filter((s: any) => s.gpa !== null && s.gpa < 2.5).length,
    excellent: students.filter((s: any) => s.gpa !== null && s.gpa >= 4.5).length,
  }), [students]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Users className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Донишҷӯёни факултет</h1>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <SmartStatCard label="Ҳамагӣ" value={stats.total} icon={Users} tone="blue" />
        <SmartStatCard label="Фаъол" value={stats.active} icon={UserCheck} tone="green" />
        <SmartStatCard label="Хатарнок (GPA<2.5)" value={stats.risk} icon={UserX} tone="rose" />
        <SmartStatCard label="Аълохон (≥4.5)" value={stats.excellent} icon={GraduationCap} tone="violet" />
      </div>

      <SmartCard
        title={`Рӯйхати донишҷӯён (${filtered.length})`}
        number="01"
        action={
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ҷустуҷӯ…"
                className="h-8 pl-7 text-xs w-52"
              />
            </div>
            <select
              className="text-xs border border-border rounded px-2 py-1.5 bg-background shadow-sm focus:ring-1 focus:ring-primary outline-none"
              value={filterCourse}
              onChange={(e) => setFilterCourse(e.target.value)}
            >
              <option value="all">Ҳама курсҳо</option>
              {[1, 2, 3, 4, 5, 6].map((c) => (
                <option key={c} value={c}>{c}-ум курс</option>
              ))}
            </select>
          </div>
        }
      >
        <SmartTable
          rows={filtered as any[]}
          rowKey={(r) => r.id}
          emptyMessage={isLoading ? "Боргузорӣ…" : "Ягон донишҷӯ ёфт нашуд"}
          columns={[
            {
              key: "name",
              header: "Донишҷӯ",
              render: (r) => (
                <button
                  onClick={() => navigate(`/shared/students/${r.id}`)}
                  className="flex items-center gap-2 text-left hover:opacity-80 transition-opacity"
                >
                  <div className="h-8 w-8 rounded-full bg-muted overflow-hidden border border-border shrink-0">
                    {r.profile?.avatar_url ? (
                      <img src={r.profile.avatar_url} className="h-full w-full object-cover" />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center text-[10px] font-bold text-muted-foreground">
                        {r.profile?.last_name?.[0]}{r.profile?.first_name?.[0]}
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="font-semibold text-sm text-[hsl(var(--sm-primary))] hover:underline">
                      {r.profile?.last_name} {r.profile?.first_name}
                    </div>
                    <div className="text-[10px] text-muted-foreground font-mono uppercase">
                      {r.student_id_number}
                    </div>
                  </div>
                </button>
              ),
            },
            { key: "group", header: "Гурӯҳ", render: (r) => r.group?.name ?? "—", width: "100px" },
            { key: "course", header: "Курс", numeric: true, width: "60px", render: (r) => <span className="font-bold">{r.course}</span> },
            { key: "level", header: "Дараҷа", width: "100px", render: (r) => LEVEL_LABEL[r.education_level ?? ""] ?? r.education_level ?? "—" },
            { key: "form", header: "Шакл", width: "90px", render: (r) => FORM_LABEL[r.study_form ?? ""] ?? r.study_form ?? "—" },
            { key: "funding", header: "Асос", width: "110px", render: (r) => FUNDING_LABEL[r.funding_type ?? ""] ?? r.funding_type ?? "—" },
            { key: "year", header: "Соли қабул", numeric: true, width: "90px", render: (r) => r.admission_year ?? "—" },
            { key: "specialty", header: "Ихтисос", render: (r) => r.specialty ?? "—" },
            {
              key: "gpa",
              header: "GPA",
              numeric: true,
              width: "70px",
              render: (r) => (
                <span className={
                  r.gpa == null ? "text-muted-foreground"
                  : r.gpa >= 4.5 ? "text-emerald-600 font-bold"
                  : r.gpa < 2.5 ? "text-rose-600 font-bold"
                  : "font-semibold"
                }>
                  {r.gpa != null ? Number(r.gpa).toFixed(2) : "—"}
                </span>
              ),
            },
            { key: "credits", header: "Кредит", numeric: true, width: "75px", render: (r) => r.total_credits_earned ?? 0 },
            {
              key: "status",
              header: "Ҳолат",
              width: "120px",
              render: (r) => {
                const s = STATUS_LABEL[r.status ?? ""] ?? { label: r.status ?? "—", tone: "neutral" as const };
                return <SmartBadge variant={s.tone}>{s.label}</SmartBadge>;
              },
            },
          ]}
        />
      </SmartCard>
    </div>
  );
}
