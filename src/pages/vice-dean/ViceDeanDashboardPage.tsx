import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { SmartStatCard, SmartTable, SmartBadge } from "@/components/smart";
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
  Wallet,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  ShieldAlert,
} from "lucide-react";
import { motion } from "framer-motion";

export default function ViceDeanDashboardPage() {
  const { roles } = useAuth();
  const navigate = useNavigate();
  const facultyId = roles.find((r) => r.role === "vice_dean" || r.role === "dean")?.faculty_id;

  const { data: faculty } = useQuery({
    queryKey: ["vd-faculty", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("faculties")
        .select("id, name_tg, code")
        .eq("id", facultyId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["vd-dashboard-stats", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      try {
        const [
          { count: pc },
          { count: vc },
          { count: rc },
          { count: ts },
          { count: tg },
          { count: ra },
          { data: contracts },
          { data: attendance },
        ] = await Promise.all([
          supabase.from("student_contracts").select("student:students!inner(faculty_id)", { count: "exact", head: true }).eq("status", "submitted").eq("student.faculty_id", facultyId!),
          supabase.from("student_contracts").select("student:students!inner(faculty_id)", { count: "exact", head: true }).eq("status", "verified").eq("student.faculty_id", facultyId!),
          supabase.from("student_contracts").select("student:students!inner(faculty_id)", { count: "exact", head: true }).eq("status", "rejected").eq("student.faculty_id", facultyId!),
          supabase.from("students").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId!),
          supabase.from("groups").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId!).is("deleted_at", null),
          supabase.from("risk_alerts").select("student:students!inner(faculty_id)", { count: "exact", head: true }).eq("is_resolved", false).eq("student.faculty_id", facultyId!),
          supabase.from("student_contracts").select("balance_amount, student:students!inner(faculty_id)").eq("student.faculty_id", facultyId!),
          supabase.from("attendance").select("status, student:students!inner(faculty_id)").eq("student.faculty_id", facultyId!).limit(1000),
        ]);

        const totalDebt = ((contracts as any[]) ?? []).reduce((acc, c) => acc + (Number(c.balance_amount) || 0), 0);
        const att = (attendance as any[]) ?? [];
        let attRate: number | null = null;
        if (att.length > 0) {
          const present = att.filter((a) => a.status === "present").length;
          attRate = (present / att.length) * 100;
        }

        return {
          pendingContracts: pc ?? 0,
          verifiedContracts: vc ?? 0,
          rejectedContracts: rc ?? 0,
          totalStudents: ts ?? 0,
          totalGroups: tg ?? 0,
          riskAlerts: ra ?? 0,
          totalDebt,
          attendanceRate: attRate,
        };
      } catch (err) {
        console.error("Dashboard stats error:", err);
        return {
          pendingContracts: 0,
          verifiedContracts: 0,
          rejectedContracts: 0,
          totalStudents: 0,
          totalGroups: 0,
          riskAlerts: 0,
          totalDebt: 0,
          attendanceRate: null,
        };
      }
    },
  });

  const { data: pendingContracts = [], isLoading: pendingLoading } = useQuery({
    queryKey: ["vd-pending-contracts", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("student_contracts")
        .select("id, amount, created_at, status, contract_number, student:students!inner(faculty_id, profile:profiles!students_user_id_fkey(first_name, last_name), group:groups(name))")
        .eq("status", "submitted")
        .eq("student.faculty_id", facultyId!)
        .order("created_at", { ascending: false })
        .limit(5);
      if (error) throw error;
      return data as any[];
    },
  });

  if (!facultyId) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <PremiumCard title="Дастрасӣ маҳдуд аст" icon={ShieldAlert} tone="rose" className="max-w-md text-center p-8">
          <p className="text-slate-500 font-medium mb-6">
            Шумо ҳамчун муовини декан ба қайд гирифта шудаед, вале ба ягон факултет вобаста нашудаед. Лутфан ба администратор муроҷиат кунед.
          </p>
          <Button onClick={() => navigate("/")} variant="outline" className="rounded-xl px-8 font-black">
            БА ПАНЕЛИ АСОСӢ
          </Button>
        </PremiumCard>
      </div>
    );
  }

  return (
    <div className="space-y-10 pb-20 animate-in fade-in duration-700">
      {/* ── Header Section ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.3em] text-indigo-500">
             <div className="w-8 h-[2px] bg-indigo-500" />
             Faculty Operations
          </div>
          <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">
            {faculty?.name_tg || "Панели муовин"}
          </h1>
          <p className="text-slate-400 font-medium text-lg flex items-center gap-2">
            Муовини декан · <span className="text-indigo-600 font-black">{faculty?.code}</span>
          </p>
        </div>

        <div className="flex items-center gap-4 bg-white/40 backdrop-blur-xl p-3 rounded-[30px] border border-white shadow-2xl shadow-slate-200/50">
          <div className="text-right px-4 border-r border-slate-100">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Амалҳои фаврӣ</p>
            <p className="text-sm font-black text-slate-800">Идоракунӣ</p>
          </div>
          <div className="flex gap-2">
            <Button size="icon" onClick={() => navigate("/vice-dean/approvals")} className="h-12 w-12 rounded-2xl bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-500/20 p-0 relative">
              <Inbox className="h-5 w-5 text-white" />
              {stats?.pendingContracts > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-rose-500 rounded-full border-2 border-white text-[10px] font-black flex items-center justify-center text-white animate-pulse">
                  {stats.pendingContracts}
                </span>
              )}
            </Button>
            <Button size="icon" onClick={() => navigate("/vice-dean/at-risk")} className="h-12 w-12 rounded-2xl bg-rose-500 hover:bg-rose-600 shadow-lg shadow-rose-500/20 p-0">
              <AlertTriangle className="h-5 w-5 text-white" />
            </Button>
          </div>
        </div>
      </div>

      {/* ── Stats Grid ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <SmartStatCard 
          label="Интизорӣ" 
          value={stats?.pendingContracts ?? 0} 
          icon={Clock} 
          tone="amber" 
          className="premium-shadow border-none bg-white/60 backdrop-blur-md"
          badge={stats?.pendingContracts > 0 ? "НАВ" : null}
        />
        <SmartStatCard 
          label="Қарзи умумӣ" 
          value={`${(stats?.totalDebt || 0).toLocaleString()} TJS`} 
          icon={Wallet} 
          tone="orange" 
          className="premium-shadow border-none bg-white/60 backdrop-blur-md"
        />
        <SmartStatCard 
          label="Донишҷӯён" 
          value={stats?.totalStudents ?? 0} 
          icon={Users2} 
          tone="blue" 
          className="premium-shadow border-none bg-white/60 backdrop-blur-md"
        />
        <SmartStatCard 
          label="Иштирок" 
          value={stats?.attendanceRate != null ? `${stats.attendanceRate.toFixed(0)}%` : "—"} 
          icon={CalendarCheck} 
          tone="cyan" 
          className="premium-shadow border-none bg-white/60 backdrop-blur-md"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* ── Pending Approvals ── */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-black text-slate-800 flex items-center gap-3">
              <Inbox className="h-6 w-6 text-indigo-500" />
              Тасдиқҳои интизорӣ
            </h2>
            <Button variant="link" onClick={() => navigate("/vice-dean/approvals")} className="text-indigo-600 font-black text-xs uppercase tracking-widest gap-1 p-0">
              ҲАМААШ <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl shadow-slate-200/40">
            <SmartTable
              rows={pendingContracts}
              rowKey={(r) => r.id}
              emptyMessage={pendingLoading ? "Боргузорӣ…" : "Тасдиқи интизорӣ нест"}
              columns={[
                { 
                  key: "student", 
                  header: "Донишҷӯ", 
                  render: (r) => (
                    <div className="flex items-center gap-3 py-1">
                      <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-black text-[10px]">
                        {r.student?.profile?.first_name?.[0]}{r.student?.profile?.last_name?.[0]}
                      </div>
                      <div>
                        <p className="font-bold text-slate-900 text-sm">
                          {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                        </p>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tight">
                          {r.student?.group?.name}
                        </p>
                      </div>
                    </div>
                  ) 
                },
                { 
                  key: "amount", 
                  header: "Маблағ", 
                  numeric: true,
                  render: (r) => <span className="font-black text-slate-900 tabular-nums">{Number(r.amount).toLocaleString()}</span> 
                },
                { 
                  key: "date", 
                  header: "Сана", 
                  width: "120px",
                  render: (r) => <span className="text-[11px] font-bold text-slate-400">{new Date(r.created_at).toLocaleDateString("tg-TJ")}</span> 
                },
                {
                  key: "action",
                  header: "",
                  width: "100px",
                  render: (r) => (
                    <Button variant="ghost" size="sm" onClick={() => navigate("/vice-dean/approvals")} className="rounded-lg h-8 px-3 font-black text-[10px] text-indigo-600 hover:bg-indigo-50">
                      ДИДАН
                    </Button>
                  )
                }
              ]}
            />
          </PremiumCard>
        </div>

        {/* ── Status Monitoring ── */}
        <div className="space-y-6">
          <h2 className="text-2xl font-black text-slate-800 flex items-center gap-3">
            <ShieldAlert className="h-6 w-6 text-rose-500" />
            Мониторинг
          </h2>
          
          <div className="space-y-4">
            <PremiumCard className="bg-slate-900 text-white border-none shadow-2xl relative overflow-hidden group cursor-pointer" onClick={() => navigate("/vice-dean/at-risk")}>
              <div className="absolute top-0 right-0 w-32 h-32 bg-rose-500/10 rounded-full blur-2xl transition-transform group-hover:scale-150 duration-700" />
              <div className="relative z-10 flex flex-col justify-between h-full">
                <div className="flex justify-between items-start">
                  <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center">
                    <AlertTriangle className="h-6 w-6 text-rose-400" />
                  </div>
                  <ArrowUpRight className="h-5 w-5 text-white/20 group-hover:text-white transition-colors" />
                </div>
                <div className="mt-6">
                  <p className="text-[10px] font-black text-white/40 uppercase tracking-widest">Донишҷӯёни дар хатар</p>
                  <h3 className="text-4xl font-black mt-1 tabular-nums">{stats?.riskAlerts ?? 0}</h3>
                  <div className="mt-4 h-1 w-full bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-rose-500" style={{ width: `${Math.min((stats?.riskAlerts || 0) * 10, 100)}%` }} />
                  </div>
                </div>
              </div>
            </PremiumCard>

            <PremiumCard className="border-indigo-100 bg-white/60 backdrop-blur-md shadow-xl shadow-indigo-500/5 group cursor-pointer" onClick={() => navigate("/vice-dean/performance")}>
              <div className="flex justify-between items-start">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center">
                  <TrendingUp className="h-5 w-5 text-indigo-600" />
                </div>
                <Badge variant="secondary" className="bg-indigo-50 text-indigo-600 border-none font-black text-[10px]">
                  +2.4%
                </Badge>
              </div>
              <div className="mt-4">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Нишондиҳандаи миёна</p>
                <h3 className="text-2xl font-black text-slate-800 mt-1">92.8%</h3>
                <p className="text-[11px] font-bold text-slate-500 mt-1">Нишондиҳандаи куллӣ</p>
              </div>
            </PremiumCard>

            <PremiumCard className="border-slate-100 bg-white/60 backdrop-blur-md shadow-xl group cursor-pointer" onClick={() => navigate("/vice-dean/groups")}>
              <div className="flex justify-between items-start">
                <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center">
                  <Users2 className="h-5 w-5 text-slate-600" />
                </div>
                <ArrowUpRight className="h-5 w-5 text-slate-200 group-hover:text-slate-400 transition-colors" />
              </div>
              <div className="mt-4">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Гурӯҳҳои фаъол</p>
                <h3 className="text-2xl font-black text-slate-800 mt-1">{stats?.totalGroups ?? 0}</h3>
                <p className="text-[11px] font-bold text-slate-500 mt-1">Идоракунии гурӯҳҳо</p>
              </div>
            </PremiumCard>
          </div>
        </div>
      </div>
    </div>
  );
}
