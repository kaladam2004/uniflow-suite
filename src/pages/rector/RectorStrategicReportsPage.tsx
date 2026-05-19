import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import {
  BarChart3, TrendingUp, Award, Users, GraduationCap,
  AlertTriangle, FileText, Target, ArrowUpRight,
  Activity, Globe, DollarSign, Building2, Network,
  Users2, BookOpen, ClipboardList, Zap, RefreshCw,
  CheckCircle, XCircle, ShieldCheck, Star, FileSpreadsheet,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip as ChartTooltip, ResponsiveContainer, Cell,
  PieChart, Pie, Cell as PieCell,
} from "recharts";

export default function RectorStrategicReportsPage() {
  const [loading, setLoading] = useState(true);
  const [refreshed, setRefreshed] = useState(new Date());
  const [infra, setInfra] = useState({ students: 0, teachers: 0, faculties: 0, departments: 0, groups: 0, curriculum: 0, syllabi: 0, exams: 0 });
  const [grades, setGrades] = useState({ passed: 0, failed: 0, avgGpa: 0, total: 0 });
  const [finance, setFinance] = useState({ contracts: 0, paid: 0, balance: 0 });
  const [risks, setRisks] = useState(0);
  const [chart, setChart] = useState<{ name: string; gpa: number }[]>([]);

  const load = async () => {
    setLoading(true);
    try {
      const [stu, tea, fac, dep, grp, cur, syl, exm, ris, allC, paidC, balD] = await Promise.all([
        supabase.from("students").select("id", { count: "exact", head: true }).is("deleted_at", null),
        supabase.from("user_roles").select("id", { count: "exact", head: true }).eq("role", "teacher").is("revoked_at", null),
        supabase.from("faculties").select("id", { count: "exact", head: true }).is("deleted_at", null),
        supabase.from("departments").select("id", { count: "exact", head: true }).is("deleted_at", null),
        supabase.from("groups").select("id", { count: "exact", head: true }).is("deleted_at", null),
        supabase.from("curriculum_plans").select("id", { count: "exact", head: true }),
        supabase.from("syllabi").select("id", { count: "exact", head: true }),
        supabase.from("exams").select("id", { count: "exact", head: true }),
        supabase.from("risk_alerts").select("id", { count: "exact", head: true }).eq("is_resolved", false),
        supabase.from("student_contracts").select("id", { count: "exact", head: true }),
        supabase.from("student_contracts").select("id", { count: "exact", head: true }).eq("status", "paid"),
        supabase.from("student_contracts").select("balance_amount"),
      ]);

      setInfra({ students: stu.count ?? 0, teachers: tea.count ?? 0, faculties: fac.count ?? 0, departments: dep.count ?? 0, groups: grp.count ?? 0, curriculum: cur.count ?? 0, syllabi: syl.count ?? 0, exams: exm.count ?? 0 });
      setRisks(ris.count ?? 0);
      const bal = (balD.data ?? []).reduce((a, c) => a + (Number(c.balance_amount) || 0), 0);
      setFinance({ contracts: allC.count ?? 0, paid: paidC.count ?? 0, balance: bal });

      const { data: gr } = await supabase.from("final_results").select("final_score, is_passed").limit(15000);
      if (gr) {
        const valid = gr.filter(g => g.final_score != null);
        const passed = gr.filter(g => g.is_passed).length;
        const failed = gr.filter(g => g.is_passed === false).length;
        const avg = valid.length > 0 ? +(valid.reduce((a, g) => a + Number(g.final_score), 0) / valid.length).toFixed(2) : 0;
        setGrades({ passed, failed, avgGpa: avg, total: gr.length });
      }

      const { data: facData } = await supabase.from("faculties").select("id, name_tg").is("deleted_at", null);
      const { data: allS } = await supabase.from("students").select("id, faculty_id").is("deleted_at", null);
      const { data: allR } = await supabase.from("final_results").select("student_id, final_score").limit(15000);
      if (facData) {
        const gm = new Map<string, number[]>();
        (allR ?? []).forEach(r => { if (r.final_score != null) { const a = gm.get(r.student_id) ?? []; a.push(Number(r.final_score)); gm.set(r.student_id, a); } });
        const rows = facData.map(f => {
          const ids = (allS ?? []).filter(s => s.faculty_id === f.id).map(s => s.id);
          const sc = ids.flatMap(id => gm.get(id) ?? []);
          const gpa = sc.length > 0 ? +(sc.reduce((a, b) => a + b, 0) / sc.length).toFixed(2) : 0;
          return { name: f.name_tg.slice(0, 14), gpa };
        }).sort((a, b) => b.gpa - a.gpa).slice(0, 8);
        setChart(rows);
      }
    } catch (e) { console.error(e); }
    finally { setLoading(false); setRefreshed(new Date()); }
  };

  useEffect(() => { load(); }, []);

  const handleExportExcel = () => {
    if (loading) return;
    try {
      const wb = XLSX.utils.book_new();

      const infraRows = [
        { "Нишондиҳанда": "Факултетҳо", "Миқдор": infra.faculties },
        { "Нишондиҳанда": "Кафедраҳо", "Миқдор": infra.departments },
        { "Нишондиҳанда": "Гурӯҳҳо", "Миқдор": infra.groups },
        { "Нишондиҳанда": "Донишҷӯён", "Миқдор": infra.students },
        { "Нишондиҳанда": "Омӯзгорон", "Миқдор": infra.teachers },
        { "Нишондиҳанда": "Нақшаҳои таълимӣ", "Миқдор": infra.curriculum },
        { "Нишондиҳанда": "Силлабусҳо", "Миқдор": infra.syllabi },
        { "Нишондиҳанда": "Имтиҳонҳо", "Миқдор": infra.exams },
      ];
      const ws1 = XLSX.utils.json_to_sheet(infraRows);
      ws1["!cols"] = [{ wch: 30 }, { wch: 15 }];
      XLSX.utils.book_append_sheet(wb, ws1, "Сохтор");

      const qualityRows = [
        { "Нишондиҳанда": "GPA Миёна", "Қиймат": grades.avgGpa.toFixed(2) },
        { "Нишондиҳанда": "Муваффақшудагон", "Қиймат": grades.passed },
        { "Нишондиҳанда": "Нагузаштагон", "Қиймат": grades.failed },
        { "Нишондиҳанда": "Ҷамъи натиҷаҳо", "Қиймат": grades.total },
        { "Нишондиҳанда": "Нисбати Д/О", "Қиймат": `${ratio}:1` },
        { "Нишондиҳанда": "Хатарҳои академӣ", "Қиймат": risks },
      ];
      const ws2 = XLSX.utils.json_to_sheet(qualityRows);
      ws2["!cols"] = [{ wch: 30 }, { wch: 15 }];
      XLSX.utils.book_append_sheet(wb, ws2, "Сифати таълим");

      const financeRows = [
        { "Нишондиҳанда": "Ҷамъи шартномаҳо", "Қиймат": finance.contracts },
        { "Нишондиҳанда": "Пардохтшуда", "Қиймат": finance.paid },
        { "Нишондиҳанда": "Фоизи пардохт (%)", "Қиймат": payRate },
        { "Нишондиҳанда": "Бақияи умумӣ (TJS)", "Қиймат": finance.balance.toFixed(2) },
      ];
      const ws3 = XLSX.utils.json_to_sheet(financeRows);
      ws3["!cols"] = [{ wch: 30 }, { wch: 20 }];
      XLSX.utils.book_append_sheet(wb, ws3, "Молия");

      XLSX.writeFile(wb, `rector_strategic_${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast.success("Гузориши стратегӣ омода шуд");
    } catch (e) {
      console.error(e);
      toast.error("Хатогӣ ҳангоми содирот");
    }
  };

  const passRate = grades.total > 0 ? Math.round((grades.passed / grades.total) * 100) : 0;
  const payRate = finance.contracts > 0 ? Math.round((finance.paid / finance.contracts) * 100) : 0;
  const ratio = infra.teachers > 0 ? Math.round(infra.students / infra.teachers) : 0;

  const pieData = [
    { name: "Муваффақ", value: grades.passed, fill: "#10b981" },
    { name: "Нагузашт", value: grades.failed, fill: "#f43f5e" },
  ].filter(d => d.value > 0);

  return (
    <div className="space-y-8 animate-in fade-in duration-500">

      {/* HERO */}
      <div className="relative overflow-hidden rounded-3xl p-8 text-white"
        style={{ background: "linear-gradient(135deg, #0f172a 0%, #2d1b69 45%, #1a0a2e 75%, #0f172a 100%)" }}>
        <div className="absolute top-0 right-1/3 w-80 h-80 rounded-full opacity-20 blur-3xl pointer-events-none"
          style={{ background: "radial-gradient(circle, #a855f7, transparent)" }} />
        <div className="absolute bottom-0 left-1/4 w-64 h-64 rounded-full opacity-15 blur-3xl pointer-events-none"
          style={{ background: "radial-gradient(circle, #6366f1, transparent)" }} />

        <div className="relative z-10 flex flex-col lg:flex-row justify-between items-start lg:items-end gap-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-purple-500/30 bg-purple-500/10 backdrop-blur-sm">
              <Activity className="h-3.5 w-3.5 text-emerald-400 animate-pulse" />
              <span className="text-[11px] font-black text-purple-300 uppercase tracking-[0.25em]">Strategic Intelligence Hub</span>
            </div>
            <h1 className="text-4xl lg:text-5xl font-black tracking-tight leading-none">
              Гузоришҳои <span className="text-transparent bg-clip-text" style={{ backgroundImage: "linear-gradient(90deg, #c084fc, #818cf8)" }}>Стратегӣ</span>
            </h1>
            <p className="text-slate-400 text-sm max-w-md leading-relaxed">
              Назари панорамии ҳолати донишгоҳ — сохтор, сифати таълим, молия ва нишондиҳандаҳои стратегии рушд.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              {[
                { l: "GPA", v: loading ? "—" : grades.avgGpa.toFixed(2), c: "#a78bfa" },
                { l: "МУВАФФАҚИЯТ", v: loading ? "—" : `${passRate}%`, c: "#34d399" },
                { l: "ПАРДОХТ", v: loading ? "—" : `${payRate}%`, c: "#60a5fa" },
                { l: "ХАТАРҲО", v: loading ? "—" : risks, c: "#f87171" },
              ].map((m, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm">
                  <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: m.c }} />
                  <div>
                    <div className="text-[9px] font-black uppercase tracking-widest text-white/40">{m.l}</div>
                    <div className="text-lg font-black leading-none" style={{ color: m.c }}>{m.v}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" onClick={load} disabled={loading}
              className="h-12 px-6 rounded-2xl font-black bg-white/5 border-white/20 text-white hover:bg-white/10">
              <RefreshCw className={cn("h-4 w-4 mr-2", loading && "animate-spin")} /> Навсозӣ
            </Button>
            <Button onClick={handleExportExcel} disabled={loading}
              className="h-12 px-8 rounded-2xl font-black shadow-lg shadow-purple-900/50 gap-2"
              style={{ background: "linear-gradient(135deg, #7c3aed, #6366f1)" }}>
              <FileSpreadsheet className="h-4 w-4" /> Excel
            </Button>
          </div>
        </div>
      </div>

      {/* MAIN GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Infrastructure list */}
        <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="flex items-center gap-3 px-6 py-5 border-b border-slate-50">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Globe className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-black text-slate-900 text-sm">Сохтори Донишгоҳ</h3>
              <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Academic Infrastructure</p>
            </div>
          </div>
          <div className="p-4 space-y-2">
            {[
              { l: "Факултетҳо", v: infra.faculties, icon: Building2, c: "#3b82f6" },
              { l: "Кафедраҳо", v: infra.departments, icon: Network, c: "#8b5cf6" },
              { l: "Гурӯҳҳо", v: infra.groups, icon: Users2, c: "#10b981" },
              { l: "Донишҷӯён", v: infra.students, icon: GraduationCap, c: "#3b82f6" },
              { l: "Омӯзгорон", v: infra.teachers, icon: Users, c: "#f59e0b" },
              { l: "Нақшаҳо", v: infra.curriculum, icon: ClipboardList, c: "#6366f1" },
              { l: "Силлабусҳо", v: infra.syllabi, icon: BookOpen, c: "#a855f7" },
              { l: "Имтиҳонҳо", v: infra.exams, icon: FileText, c: "#f97316" },
            ].map((r, i) => (
              <div key={i} className="flex items-center justify-between p-3 rounded-2xl hover:bg-slate-50 transition-all group">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ backgroundColor: r.c + "15" }}>
                    <r.icon className="h-4 w-4" style={{ color: r.c }} />
                  </div>
                  <span className="text-sm font-bold text-slate-700">{r.l}</span>
                </div>
                <span className="text-lg font-black text-slate-900 tabular-nums">
                  {loading ? <Skeleton className="h-5 w-10" /> : r.v.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Middle: Pie + Quality */}
        <div className="space-y-6">
          {/* Pie chart */}
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <BarChart3 className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-black text-slate-900 text-sm">Натиҷаҳои Умумӣ</h3>
                <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">{grades.total.toLocaleString()} Рекорд</p>
              </div>
            </div>
            <div className="h-[180px]">
              {loading ? <Skeleton className="h-full rounded-2xl" /> : pieData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={80} dataKey="value" paddingAngle={4}>
                      {pieData.map((e, i) => <PieCell key={i} fill={e.fill} />)}
                    </Pie>
                    <ChartTooltip contentStyle={{ borderRadius: "16px", border: "none", boxShadow: "0 10px 30px rgba(0,0,0,0.1)", fontSize: "12px", fontWeight: 800 }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : <div className="h-full flex items-center justify-center text-slate-400 text-sm font-bold italic">Маълумот нест</div>}
            </div>
            <div className="flex justify-center gap-6 mt-2">
              {pieData.map((d, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: d.fill }} />
                  <span className="text-[11px] font-bold text-slate-600">{d.name}: {d.value.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Quality KPIs */}
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 space-y-3">
            <h3 className="font-black text-slate-900 text-sm mb-4">Сифати Таълим</h3>
            {[
              { l: "Муваффақ", v: grades.passed, icon: CheckCircle, c: "emerald" },
              { l: "Нагузашта", v: grades.failed, icon: XCircle, c: "rose" },
              { l: "Хатарҳо (фаъол)", v: risks, icon: AlertTriangle, c: "rose" },
              { l: "Нисбати Д/О", v: `${ratio}:1`, icon: Target, c: "indigo" },
            ].map((r, i) => (
              <div key={i} className={cn("flex items-center justify-between p-3 rounded-2xl",
                r.c === "emerald" ? "bg-emerald-50" : r.c === "rose" ? "bg-rose-50" : "bg-indigo-50"
              )}>
                <div className="flex items-center gap-3">
                  <r.icon className={cn("h-4 w-4", r.c === "emerald" ? "text-emerald-600" : r.c === "rose" ? "text-rose-600" : "text-indigo-600")} />
                  <span className="text-sm font-bold text-slate-700">{r.l}</span>
                </div>
                <span className={cn("text-lg font-black tabular-nums", r.c === "emerald" ? "text-emerald-700" : r.c === "rose" ? "text-rose-700" : "text-indigo-700")}>
                  {loading ? <Skeleton className="h-5 w-12" /> : (typeof r.v === "number" ? r.v.toLocaleString() : r.v)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Finance + AI */}
        <div className="space-y-6">
          {/* Finance */}
          <div className="rounded-3xl p-6 text-white overflow-hidden relative"
            style={{ background: "linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)" }}>
            <div className="absolute top-0 right-0 w-32 h-32 opacity-20 blur-3xl"
              style={{ background: "radial-gradient(circle, #c084fc, transparent)" }} />
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
                  <DollarSign className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-black text-base">Молиявӣ</p>
                  <p className="text-white/50 text-[10px] font-black uppercase tracking-widest">Financial Dashboard</p>
                </div>
              </div>
              <div className="space-y-2 mb-4 text-[12px] font-black text-white/70 flex justify-between">
                <span>Пардохтшуда</span>
                <span>{loading ? "—" : `${payRate}%`}</span>
              </div>
              <div className="h-3 bg-white/15 rounded-full overflow-hidden mb-4">
                <div className="h-full bg-white rounded-full transition-all duration-1000" style={{ width: `${payRate}%` }} />
              </div>
              <div className="flex justify-between text-[11px] font-bold text-white/50 mb-6">
                <span>{finance.paid.toLocaleString()} пардохтшуда</span>
                <span>{finance.contracts.toLocaleString()} умумӣ</span>
              </div>
              <div className="border-t border-white/15 pt-4">
                <p className="text-white/50 text-[10px] font-black uppercase tracking-widest">Бақияи умумӣ</p>
                <p className="text-3xl font-black mt-1">
                  {loading ? "—" : `${(finance.balance / 1000).toFixed(1)}k TJS`}
                </p>
              </div>
            </div>
          </div>

          {/* AI Insight */}
          <div className="rounded-3xl p-6 text-white overflow-hidden relative"
            style={{ background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)" }}>
            <div className="absolute top-0 right-0 w-24 h-24 opacity-20 blur-2xl"
              style={{ background: "radial-gradient(circle, #818cf8, transparent)" }} />
            <div className="relative z-10 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/20 flex items-center justify-center">
                  <Zap className="h-5 w-5 text-indigo-400" />
                </div>
                <div>
                  <p className="font-black">AI Executive Insight</p>
                  <p className="text-white/40 text-[10px] font-black uppercase tracking-widest">Strategic Recommendation</p>
                </div>
              </div>
              <p className="text-white/60 text-sm leading-relaxed">
                {loading ? "Таҳлил дар ҳоли оростан..." : `Дар асоси маълумот, ${passRate}% донишҷӯён муваффақ шуданд. Нисбати донишҷӯ ба омӯзгор ${ratio}:1 мебошад.`}
              </p>
              <Button onClick={handleExportExcel} disabled={loading} className="w-full rounded-2xl font-black text-sm gap-2"
                style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
                <FileSpreadsheet className="h-4 w-4" /> Зеркашии Excel
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* GPA BAR CHART */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-8">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-black text-slate-900">GPA аз рӯи Факултетҳо — Таҳлили Муқоисавӣ</h3>
              <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Comparative Academic Index · Faculty Level</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {[{ c: "bg-emerald-500", l: "≥70 Аъло" }, { c: "bg-indigo-500", l: "50–70 Хуб" }, { c: "bg-rose-500", l: "<50 Паст" }].map((i, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <div className={cn("w-3 h-3 rounded-full", i.c)} />
                <span className="text-[11px] font-bold text-slate-500">{i.l}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="h-[280px]">
          {loading ? <Skeleton className="h-full rounded-2xl" /> : chart.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} margin={{ top: 10, right: 20, left: -10, bottom: 40 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f8fafc" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700, fill: "#94a3b8" }} angle={-25} textAnchor="end" interval={0} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: "#94a3b8" }} domain={[0, 100]} />
                <ChartTooltip contentStyle={{ borderRadius: "16px", border: "none", boxShadow: "0 20px 40px rgba(0,0,0,0.1)", fontSize: "12px", fontWeight: 800 }} />
                <Bar dataKey="gpa" name="GPA" radius={[10, 10, 0, 0]} barSize={32}>
                  {chart.map((e, i) => <Cell key={i} fill={e.gpa >= 70 ? "#10b981" : e.gpa >= 50 ? "#6366f1" : "#f43f5e"} fillOpacity={0.9} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : <div className="h-full flex items-center justify-center text-slate-400 font-bold italic text-sm">Маълумоти кофӣ нест</div>}
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between py-4 border-t border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center"><ShieldCheck className="h-4 w-4 text-slate-600" /></div>
          <div>
            <p className="text-xs font-black text-slate-700 uppercase tracking-widest">University Strategic Monitor v2.0</p>
            <p className="text-[10px] text-slate-400 font-bold">Охирин навсозӣ: {refreshed.toLocaleString()}</p>
          </div>
        </div>
        <Button variant="ghost" onClick={load} disabled={loading} className="rounded-xl font-black text-[10px] uppercase tracking-widest gap-2 text-slate-400 hover:text-purple-600">
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /> НАВСОЗИИ ЗИНДА
        </Button>
      </div>

    </div>
  );
}
