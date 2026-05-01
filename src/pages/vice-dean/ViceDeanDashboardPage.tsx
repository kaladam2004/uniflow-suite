import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { EightBlockGrid } from "@/components/dashboard/EightBlockGrid";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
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
      <PremiumCard title="Факултет таъин нашудааст" icon={AlertTriangle} iconColor="text-rose-500">
        <p className="text-sm text-muted-foreground">
          Шумо ҳамчун муовини декан вале ба ягон факултет таъин нашудаед.
        </p>
      </PremiumCard>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      {/* Hero Section */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-900 to-slate-900 p-8 text-white shadow-xl">
        <div className="relative z-10 space-y-4">
          <div className="flex items-center gap-2 text-indigo-300 font-bold text-xs uppercase tracking-widest">
            <Sparkles className="h-4 w-4 text-amber-400" />
            Муовини декан · {faculty?.code}
          </div>
          <div className="space-y-1">
            <h1 className="text-3xl font-black tracking-tight">
              {faculty?.name || <Skeleton className="h-9 w-64 bg-slate-700" />}
            </h1>
            <p className="text-indigo-200/70 text-sm font-medium max-w-xl">
              Тасдиқҳои шартномаҳо, назорати иштирок ва натиҷаҳои таҳсили донишҷӯён.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button asChild className="premium-btn-primary">
              <Link to="/vice-dean/approvals">
                <Inbox className="h-4 w-4 mr-2" />
                Inbox ({counts?.pendingContracts ?? 0})
              </Link>
            </Button>
            <Button asChild variant="outline" className="bg-white/5 border-white/10 hover:bg-white/10 text-white">
              <Link to="/vice-dean/at-risk">
                <AlertTriangle className="h-4 w-4 mr-2" />
                Хатарҳо
              </Link>
            </Button>
          </div>
        </div>
        <div className="absolute -right-12 -bottom-12 h-64 w-64 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />
      </div>

      {/* Stats Grid */}
      <EightBlockGrid>
        <PremiumCard
          title="Интизорӣ"
          description="Тасдиқи шартнома"
          icon={Inbox}
          iconColor="text-amber-500"
          className={cn(counts?.pendingContracts ? "bg-amber-50 border-amber-200" : "bg-slate-50/50")}
        >
          <div className="flex items-end justify-between">
            <span className={cn("text-3xl font-black", counts?.pendingContracts ? "text-amber-600" : "")}>
              {loading ? <Skeleton className="h-9 w-12" /> : counts?.pendingContracts}
            </span>
            {counts?.pendingContracts ? <Badge className="bg-amber-500">PENDING</Badge> : null}
          </div>
        </PremiumCard>

        <PremiumCard
          title="Тасдиқшуда"
          icon={Receipt}
          iconColor="text-emerald-500"
          className="bg-emerald-50/30 border-emerald-100/50"
        >
          <div className="flex items-end justify-between">
            <span className="text-3xl font-black">{loading ? <Skeleton className="h-9 w-12" /> : counts?.verifiedContracts}</span>
            <div className="text-xs font-bold text-emerald-600 bg-emerald-100/50 px-2 py-1 rounded">VERIFIED</div>
          </div>
        </PremiumCard>

        <PremiumCard
          title="Раднашуда"
          icon={AlertTriangle}
          iconColor="text-rose-500"
          className="bg-rose-50/30 border-rose-100/50"
        >
          <div className="flex items-end justify-between">
            <span className="text-3xl font-black">{loading ? <Skeleton className="h-9 w-12" /> : counts?.rejectedContracts}</span>
            <div className="text-xs font-bold text-rose-600 bg-rose-100/50 px-2 py-1 rounded">REJECTED</div>
          </div>
        </PremiumCard>

        <PremiumCard
          title="Қарзи умумӣ"
          icon={TrendingUp}
          iconColor="text-orange-500"
          className="bg-orange-50/30 border-orange-100/50"
        >
          <div className="flex items-end justify-between">
            <span className="text-2xl font-black">{loading ? <Skeleton className="h-8 w-24" /> : `${counts?.totalDebt.toLocaleString()} TJS`}</span>
          </div>
        </PremiumCard>

        <PremiumCard
          title="Донишҷӯён"
          icon={GraduationCap}
          iconColor="text-blue-500"
          className="bg-blue-50/30 border-blue-100/50"
        >
          <div className="flex items-end justify-between">
            <span className="text-3xl font-black">{loading ? <Skeleton className="h-9 w-12" /> : counts?.totalStudents}</span>
            <div className="text-[10px] uppercase font-black text-blue-600 tracking-tighter">TOTAL</div>
          </div>
        </PremiumCard>

        <PremiumCard
          title="Гурӯҳҳо"
          icon={Users2}
          iconColor="text-violet-500"
          className="bg-violet-50/30 border-violet-100/50"
        >
          <div className="flex items-end justify-between">
            <span className="text-3xl font-black">{loading ? <Skeleton className="h-9 w-12" /> : counts?.totalGroups}</span>
            <div className="text-[10px] uppercase font-black text-violet-600 tracking-tighter">ACTIVE</div>
          </div>
        </PremiumCard>

        <PremiumCard
          title="Хатарҳо"
          icon={AlertTriangle}
          iconColor="text-rose-500"
          className={cn(counts?.riskAlerts ? "bg-rose-50 border-rose-200" : "bg-slate-50/50")}
        >
          <div className="flex items-end justify-between">
            <span className={cn("text-3xl font-black", counts?.riskAlerts ? "text-rose-600" : "")}>
              {loading ? <Skeleton className="h-9 w-12" /> : counts?.riskAlerts}
            </span>
            {counts?.riskAlerts ? <Badge variant="destructive">AT RISK</Badge> : null}
          </div>
        </PremiumCard>

        <PremiumCard
          title="Иштирок"
          icon={CalendarCheck}
          iconColor="text-cyan-500"
          className="bg-cyan-50/30 border-cyan-100/50"
        >
          <div className="flex items-end justify-between gap-4">
            <span className="text-3xl font-black">{counts?.attendanceRate != null ? `${counts.attendanceRate.toFixed(0)}%` : "—"}</span>
            <div className="flex-1 mb-2">
               <div className="h-1.5 w-full bg-cyan-100 rounded-full overflow-hidden">
                 <div className="h-full bg-cyan-500" style={{ width: `${counts?.attendanceRate || 0}%` }} />
               </div>
            </div>
          </div>
        </PremiumCard>
      </EightBlockGrid>

      {/* Tables Section */}
      <PremiumCard
        title="Тасдиқҳои интизорӣ"
        description="Рӯйхати шартномаҳо барои баррасӣ"
        icon={Inbox}
        className="p-0 overflow-hidden"
        actions={
          <Button variant="ghost" size="sm" asChild className="text-xs font-bold text-primary hover:bg-primary/5">
            <Link to="/vice-dean/approvals">Ҳамааш <ChevronRight className="h-4 w-4 ml-1" /></Link>
          </Button>
        }
      >
        <div className="overflow-x-auto">
          <table className="smart-table">
            <thead>
              <tr>
                <th>Донишҷӯ</th>
                <th>Гурӯҳ</th>
                <th className="text-right">Маблағ (TJS)</th>
                <th className="text-right">Сана</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td><Skeleton className="h-4 w-48" /></td>
                    <td><Skeleton className="h-4 w-20" /></td>
                    <td className="text-right"><Skeleton className="h-4 w-16 ml-auto" /></td>
                    <td className="text-right"><Skeleton className="h-4 w-24 ml-auto" /></td>
                  </tr>
                ))
              ) : pending.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center py-12 text-muted-foreground">
                    <div className="flex flex-col items-center gap-2">
                      <Inbox className="h-8 w-8 opacity-20" />
                      <p>Тасдиқи интизорӣ нест</p>
                    </div>
                  </td>
                </tr>
              ) : (
                pending.map((r) => (
                  <tr key={r.id}>
                    <td className="font-bold text-sm text-slate-700">{r.studentName}</td>
                    <td className="text-xs font-medium text-muted-foreground">{r.groupName}</td>
                    <td className="text-right font-mono font-bold text-slate-900">{r.amount.toLocaleString()}</td>
                    <td className="text-right text-xs text-muted-foreground">
                      {r.submittedAt ? new Date(r.submittedAt).toLocaleDateString("tg-TJ") : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </PremiumCard>
    </div>
  );
}
