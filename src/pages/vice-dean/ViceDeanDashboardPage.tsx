import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartStatCard, SmartTable, SmartBadge } from "@/components/smart";
import {
  Inbox,
  Receipt,
  Users2,
  GraduationCap,
  AlertTriangle,
  TrendingUp,
  CalendarCheck,
  ChevronRight,
  Sparkles,
} from "lucide-react";

interface FacultyInfo {
  id: string;
  name: string;
  code: string;
}

interface Counts {
  pendingContracts: number;
  verifiedContracts: number;
  rejectedContracts: number;
  totalStudents: number;
  totalGroups: number;
  riskAlerts: number;
  totalDebt: number;
  attendanceRate: number | null;
}

interface PendingRow {
  id: string;
  studentName: string;
  groupName: string;
  amount: number;
  submittedAt: string | null;
}

export default function ViceDeanDashboardPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "vice_dean")?.faculty_id;

  const [faculty, setFaculty] = useState<FacultyInfo | null>(null);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [pending, setPending] = useState<PendingRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facultyId) {
      setLoading(false);
      return;
    }
    (async () => {
      setLoading(true);

      const [
        { data: fac },
        { count: pc },
        { count: vc },
        { count: rc },
        { count: ts },
        { count: tg },
        { count: ra },
        { data: contracts },
        { data: attendance },
        { data: pendingList },
      ] = await Promise.all([
        supabase.from("faculties").select("id, name_tg, code").eq("id", facultyId).maybeSingle(),
        supabase.from("student_contracts").select("students!inner(faculty_id)", { count: "exact", head: true }).eq("status", "submitted").eq("students.faculty_id", facultyId),
        supabase.from("student_contracts").select("students!inner(faculty_id)", { count: "exact", head: true }).eq("status", "verified").eq("students.faculty_id", facultyId),
        supabase.from("student_contracts").select("students!inner(faculty_id)", { count: "exact", head: true }).eq("status", "rejected").eq("students.faculty_id", facultyId),
        supabase.from("students").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId),
        supabase.from("groups").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId).is("deleted_at", null),
        supabase.from("risk_alerts").select("students!inner(faculty_id)", { count: "exact", head: true }).eq("is_resolved", false).eq("students.faculty_id", facultyId),
        supabase.from("student_contracts").select("balance_amount, students!inner(faculty_id)").eq("students.faculty_id", facultyId),
        supabase.from("attendance").select("status, students!inner(faculty_id)").eq("students.faculty_id", facultyId).limit(2000),
        supabase
          .from("student_contracts")
          .select("id, amount, created_at, student:students!inner(faculty_id, profile:profiles!students_user_id_fkey(first_name, last_name), group:groups(name))")
          .eq("status", "submitted")
          .eq("student.faculty_id", facultyId)
          .order("created_at", { ascending: false })
          .limit(8),
      ]);

      const totalDebt = ((contracts as any[]) ?? []).reduce((acc, c) => acc + (Number(c.balance_amount) || 0), 0);
      const att = (attendance as any[]) ?? [];
      let attRate: number | null = null;
      if (att.length > 0) {
        const present = att.filter((a) => a.status === "present").length;
        attRate = (present / att.length) * 100;
      }

      setFaculty(fac ? { id: fac.id, name: fac.name_tg, code: fac.code } : null);
      setCounts({
        pendingContracts: pc ?? 0,
        verifiedContracts: vc ?? 0,
        rejectedContracts: rc ?? 0,
        totalStudents: ts ?? 0,
        totalGroups: tg ?? 0,
        riskAlerts: ra ?? 0,
        totalDebt,
        attendanceRate: attRate,
      });
      setPending(
        ((pendingList as any[]) ?? []).map((c) => ({
          id: c.id,
          studentName: [c.student?.profile?.last_name, c.student?.profile?.first_name].filter(Boolean).join(" ") || "—",
          groupName: c.student?.group?.name ?? "—",
          amount: Number(c.amount) || 0,
          submittedAt: c.created_at,
        }))
      );
      setLoading(false);
    })();
  }, [facultyId]);

  if (!facultyId) {
    return (
      <SmartCard title="Факултет таъин нашудааст">
        <p className="text-sm text-[hsl(var(--sm-text-muted))]">
          Шумо ҳамчун муовини декан вале ба ягон факултет таъин нашудаед.
        </p>
      </SmartCard>
    );
  }

  return (
    <div className="space-y-5">
      {/* Hero */}
      <div className="smart-card relative overflow-hidden bg-gradient-to-r from-[hsl(var(--sm-violet))] to-[hsl(var(--sm-blue))] text-white">
        <div className="relative z-10 p-6 flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider opacity-90">
              <Sparkles className="h-3.5 w-3.5" />
              Муовини декан · {faculty?.code}
            </div>
            <h2 className="mt-1 text-2xl font-bold">{faculty?.name}</h2>
            <p className="text-sm opacity-90 mt-1">
              Тасдиқҳои шартномаҳо, назорати иштирок ва натиҷаҳо
            </p>
          </div>
          <div className="flex gap-2">
            <Link to="/vice-dean/approvals" className="smart-pill bg-white/15 hover:bg-white/25 text-white border-white/30">
              <Inbox className="h-3.5 w-3.5 mr-1" /> Inbox ({counts?.pendingContracts ?? 0})
            </Link>
            <Link to="/vice-dean/at-risk" className="smart-pill bg-white/15 hover:bg-white/25 text-white border-white/30">
              <AlertTriangle className="h-3.5 w-3.5 mr-1" /> Хатарҳо
            </Link>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SmartStatCard label="Тасдиқҳои интизорӣ" value={counts?.pendingContracts ?? "—"} icon={Inbox} tone="amber" />
        <SmartStatCard label="Тасдиқшуда" value={counts?.verifiedContracts ?? "—"} icon={Receipt} tone="green" />
        <SmartStatCard label="Раднашуда" value={counts?.rejectedContracts ?? "—"} icon={Receipt} tone="rose" />
        <SmartStatCard label="Қарзи умумӣ" value={counts ? counts.totalDebt.toLocaleString() : "—"} icon={Receipt} tone="orange" />
        <SmartStatCard label="Донишҷӯён" value={counts?.totalStudents ?? "—"} icon={GraduationCap} tone="blue" />
        <SmartStatCard label="Гурӯҳҳо" value={counts?.totalGroups ?? "—"} icon={Users2} tone="violet" />
        <SmartStatCard label="Хатарҳо" value={counts?.riskAlerts ?? "—"} icon={AlertTriangle} tone="rose" />
        <SmartStatCard
          label="Иштирок"
          value={counts?.attendanceRate != null ? `${counts.attendanceRate.toFixed(0)}%` : "—"}
          icon={CalendarCheck}
          tone="cyan"
        />
      </div>

      {/* Inbox preview */}
      <SmartCard
        title="Тасдиқҳои интизорӣ"
        number="01"
        action={
          <Link to="/vice-dean/approvals" className="text-xs font-semibold text-[hsl(var(--sm-blue))] hover:underline inline-flex items-center">
            Кушодан <ChevronRight className="h-3 w-3" />
          </Link>
        }
      >
        <SmartTable
          rows={pending}
          rowKey={(r) => r.id}
          emptyMessage={loading ? "Боргузорӣ…" : "Тасдиқи интизорӣ нест"}
          columns={[
            { key: "name", header: "Донишҷӯ", render: (r) => <span className="font-medium">{r.studentName}</span> },
            { key: "group", header: "Гурӯҳ", render: (r) => r.groupName, width: "100px" },
            { key: "amt", header: "Маблағ", render: (r) => r.amount.toLocaleString(), numeric: true, width: "120px" },
            {
              key: "date",
              header: "Сана",
              width: "120px",
              render: (r) => <span className="text-xs">{r.submittedAt ? new Date(r.submittedAt).toLocaleDateString("tg-TJ") : "—"}</span>,
            },
          ]}
        />
      </SmartCard>
    </div>
  );
}
