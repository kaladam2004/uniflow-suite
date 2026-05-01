import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { Users, GraduationCap, UserCheck, UserX, Search } from "lucide-react";
import { Input } from "@/components/ui/input";

interface Row {
  id: string;
  fullName: string;
  studentNumber: string | null;
  groupName: string | null;
  course: number | null;
  studyForm: string | null;
  fundingType: string | null;
  educationLevel: string | null;
  admissionYear: number | null;
  specialty: string | null;
  gpa: number | null;
  credits: number;
  status: string | null;
}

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

export default function ViceDeanStudentsPage() {
  const navigate = useNavigate();
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "vice_dean")?.faculty_id;
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState<string>("all");

  useEffect(() => {
    if (!facultyId) { setLoading(false); return; }
    (async () => {
      setLoading(true);
      setError(null);
      const { data, error } = await supabase
        .from("students")
        .select(`
          id, user_id, student_id_number, course, study_form, funding_type,
          education_level, admission_year, specialty, gpa, total_credits_earned, status,
          group:groups(name)
        `)
        .eq("faculty_id", facultyId)
        .is("deleted_at", null)
        .order("course")
        .order("student_id_number")
        .limit(1000);
      if (error) {
        console.error("vice-dean students load error", error);
        setError(error.message);
        setRows([]);
      } else {
        const list = (data as any[]) ?? [];
        const userIds = list.map((s) => s.user_id).filter(Boolean);
        const { data: profs } = await supabase
          .from("profiles")
          .select("user_id, first_name, last_name, middle_name")
          .in("user_id", userIds.length ? userIds : ["00000000-0000-0000-0000-000000000000"])
          .is("deleted_at", null);
        const pMap = new Map((profs ?? []).map((p: any) => [p.user_id, p]));
        setRows(list.map((s) => {
          const p = pMap.get(s.user_id);
          return {
            id: s.id,
            fullName: p ? [p.last_name, p.first_name, p.middle_name].filter(Boolean).join(" ") : "—",
            studentNumber: s.student_id_number ?? null,
            groupName: s.group?.name ?? null,
            course: s.course,
            studyForm: s.study_form,
            fundingType: s.funding_type,
            educationLevel: s.education_level,
            admissionYear: s.admission_year,
            specialty: s.specialty,
            gpa: s.gpa,
            credits: s.total_credits_earned ?? 0,
            status: s.status,
          };
        }));
      }
      setLoading(false);
    })();
  }, [facultyId]);

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (courseFilter !== "all" && String(r.course) !== courseFilter) return false;
      if (!s) return true;
      return (
        r.fullName.toLowerCase().includes(s) ||
        (r.studentNumber ?? "").toLowerCase().includes(s) ||
        (r.groupName ?? "").toLowerCase().includes(s)
      );
    });
  }, [rows, search, courseFilter]);

  const stats = useMemo(() => ({
    total: rows.length,
    active: rows.filter((r) => r.status === "active").length,
    risk: rows.filter((r) => r.gpa !== null && r.gpa < 2.5).length,
    excellent: rows.filter((r) => r.gpa !== null && r.gpa >= 4.5).length,
  }), [rows]);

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
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
            >
              <option value="all">Ҳама курсҳо</option>
              {[1, 2, 3, 4, 5, 6].map((c) => (
                <option key={c} value={c}>{c}-ум курс</option>
              ))}
            </select>
          </div>
        }
      >
        {error && (
          <div className="mb-3 text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded px-3 py-2">
            Хато: {error}
          </div>
        )}
        <SmartTable
          rows={filtered}
          rowKey={(r) => r.id}
          emptyMessage={loading ? "Боргузорӣ…" : !facultyId ? "Факултет барои нақши шумо муайян нашудааст" : "Донишҷӯ нест"}
          columns={[
            {
              key: "name",
              header: "Ному насаб",
              render: (r) => (
                <button
                  onClick={() => navigate(`/shared/students/${r.id}`)}
                  className="text-left hover:opacity-80 transition-opacity"
                >
                  <div className="font-medium text-[hsl(var(--sm-primary))] hover:underline">{r.fullName}</div>
                  {r.studentNumber && (
                    <div className="text-[10px] text-muted-foreground font-mono uppercase">{r.studentNumber}</div>
                  )}
                </button>
              ),
            },
            { key: "group", header: "Гурӯҳ", render: (r) => r.groupName ?? "—", width: "100px" },
            { key: "course", header: "Курс", render: (r) => r.course ?? "—", numeric: true, width: "60px" },
            {
              key: "level",
              header: "Дараҷа",
              width: "100px",
              render: (r) => LEVEL_LABEL[r.educationLevel ?? ""] ?? r.educationLevel ?? "—",
            },
            {
              key: "form",
              header: "Шакл",
              width: "90px",
              render: (r) => FORM_LABEL[r.studyForm ?? ""] ?? r.studyForm ?? "—",
            },
            {
              key: "funding",
              header: "Асос",
              width: "110px",
              render: (r) => FUNDING_LABEL[r.fundingType ?? ""] ?? r.fundingType ?? "—",
            },
            { key: "year", header: "Соли қабул", numeric: true, width: "90px", render: (r) => r.admissionYear ?? "—" },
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
                  {r.gpa?.toFixed(2) ?? "—"}
                </span>
              ),
            },
            { key: "credits", header: "Кредит", numeric: true, width: "75px", render: (r) => r.credits },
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
