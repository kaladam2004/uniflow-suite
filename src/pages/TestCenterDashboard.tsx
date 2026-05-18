import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Microscope, Play, Square, FileSpreadsheet, AlertCircle, Sparkles, TrendingUp, Users, Clock } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { EightBlockGrid } from "@/components/dashboard/EightBlockGrid";
import { cn } from "@/lib/utils";

export default function TestCenterDashboard() {
  const { t } = useTranslation();

  const { data: tests = [], refetch, isLoading } = useQuery({
    queryKey: ["test-center-active-tests"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tests")
        .select(`
          *,
          subject:subjects(name_tg),
          group:groups(name)
        `)
        .neq("status", "draft")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data;
    }
  });

  const handleStatusChange = async (testId: string, newStatus: string) => {
    const { error } = await supabase
      .from("tests")
      .update({ status: newStatus as any })
      .eq("id", testId);

    if (error) {
      toast.error(t("common.error"));
    } else {
      toast.success(t("common.success"));
      refetch();
    }
  };

  const activeTests = tests.filter((tt: any) => tt.status === "active");
  const pendingTests = tests.filter((tt: any) => tt.status === "scheduled");

  return (
    <div className="space-y-8 pb-10">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-[40px] bg-gradient-to-br from-indigo-900 to-indigo-800 p-10 text-white shadow-2xl">
        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="space-y-4">
            <div className="flex items-center gap-3 text-indigo-300 font-bold text-xs uppercase tracking-[0.3em]">
              <Sparkles className="h-4 w-4" />
              {t('testCenter.aiPowered')}
            </div>
            <h1 className="text-4xl md:text-5xl font-black tracking-tight leading-none">{t('testCenter.title')}</h1>
            <p className="text-indigo-200/70 font-medium max-w-md">{t('testCenter.subtitle')}</p>
          </div>
          <div className="flex gap-4">
            <Button size="lg" className="rounded-2xl bg-white text-indigo-900 hover:bg-indigo-50 font-black uppercase text-xs tracking-widest shadow-xl shadow-indigo-950/20">
              <Play className="h-4 w-4 mr-2" /> {t('testCenter.newExam')}
            </Button>
          </div>
        </div>
        <div className="absolute -right-20 -bottom-20 w-80 h-80 bg-white/5 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* Stats Grid */}
      <EightBlockGrid>
        <PremiumCard
          title={t('testCenter.activeTests')}
          icon={Play}
          iconColor="text-emerald-500"
          className="bg-emerald-50/50 border-emerald-100"
        >
          <div className="flex items-end justify-between">
            <span className="text-4xl font-black text-slate-800">{activeTests.length}</span>
            <Badge className="bg-emerald-500 text-white border-0 font-bold uppercase tracking-widest text-[9px]">LIVE</Badge>
          </div>
        </PremiumCard>

        <PremiumCard
          title={t('testCenter.pending')}
          icon={TrendingUp}
          iconColor="text-amber-500"
          className="bg-amber-50/50 border-amber-100"
        >
          <div className="flex items-end justify-between">
            <span className="text-4xl font-black text-slate-800">{pendingTests.length}</span>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{t('testCenter.pendingApproval')}</span>
          </div>
        </PremiumCard>

        <PremiumCard
          title={t('testCenter.totalTests')}
          icon={Microscope}
          iconColor="text-indigo-500"
          className="bg-indigo-50/50 border-indigo-100"
        >
          <div className="flex items-end justify-between">
            <span className="text-4xl font-black text-slate-800">{tests.length}</span>
          </div>
        </PremiumCard>

        <PremiumCard title={t('testCenter.aiAssistant')} glass className="lg:col-span-1">
          <div className="flex items-center gap-3">
             <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-black text-sm shadow-lg shadow-indigo-500/30">AI</div>
             <p className="text-xs font-bold text-slate-600">{t('testCenter.aiAssistantDesc')}</p>
          </div>
        </PremiumCard>
      </EightBlockGrid>

      {/* Main Management Area */}
      <div className="bg-white/80 backdrop-blur-xl rounded-[40px] border border-white shadow-xl overflow-hidden p-8">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-xl font-black text-slate-800 uppercase tracking-widest flex items-center gap-3">
            <div className="w-2 h-6 bg-indigo-600 rounded-full" />
            {t('testCenter.testManagement')}
          </h2>
          <Button variant="outline" className="rounded-xl border-slate-200 bg-white font-bold text-slate-500">
             <FileSpreadsheet className="h-4 w-4 mr-2" /> {t('testCenter.generalReport')}
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="px-6 py-4 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">{t('testCenter.tableSubjectGroup')}</th>
                <th className="px-6 py-4 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">{t('testCenter.tableStatus')}</th>
                <th className="px-6 py-4 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">{t('testCenter.duration')}</th>
                <th className="px-6 py-4 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">{t('testCenter.tableDate')}</th>
                <th className="px-6 py-4 text-right text-[10px] font-black uppercase tracking-widest text-slate-400">{t('testCenter.tableActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse"><td colSpan={5} className="h-16 bg-slate-50/50" /></tr>
                ))
              ) : tests.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-20 text-center text-slate-300 italic">
                    <AlertCircle className="h-10 w-10 mx-auto mb-4 opacity-20" />
                    {t('testCenter.noTests')}
                  </td>
                </tr>
              ) : (
                tests.map((test: any) => (
                  <tr key={test.id} className="group hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-6 font-bold">
                      <div className="text-slate-800">{test.subject?.name_tg}</div>
                      <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-1">
                        <Users className="h-3 w-3" /> {test.group?.name}
                      </div>
                    </td>
                    <td className="px-6 py-6">
                      <Badge className={cn(
                        "rounded-full px-3 py-1 font-black uppercase text-[9px] tracking-widest border",
                        test.status === "active" ? "bg-emerald-50 text-emerald-600 border-emerald-100" :
                        test.status === "completed" ? "bg-slate-100 text-slate-400 border-slate-200" :
                        "bg-indigo-50 text-indigo-600 border-indigo-100"
                      )}>
                        {test.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-6 font-black text-slate-600 text-sm">
                      <div className="flex items-center gap-2">
                        <Clock className="h-3 w-3 text-slate-300" />
                        {test.time_limit_min ?? "—"} {t('testCenter.minutes')}
                      </div>
                    </td>
                    <td className="px-6 py-6 text-xs text-slate-500 font-bold uppercase tracking-widest">
                       {test.starts_at ? format(new Date(test.starts_at), "dd MMM, HH:mm") : "—"}
                    </td>
                    <td className="px-6 py-6 text-right">
                      <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        {test.status === "scheduled" && (
                          <Button size="sm" className="rounded-xl bg-emerald-600 font-black h-9 px-4" onClick={() => handleStatusChange(test.id, "active")}>
                            {t('testCenter.activate')}
                          </Button>
                        )}
                        {test.status === "active" && (
                          <Button size="sm" variant="destructive" className="rounded-xl font-black h-9 px-4" onClick={() => handleStatusChange(test.id, "completed")}>
                            <Square className="h-3 w-3 mr-2" /> {t('testCenter.stop')}
                          </Button>
                        )}
                        <Button size="sm" variant="outline" className="rounded-xl border-slate-200 h-9 w-9 p-0">
                          <FileSpreadsheet className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
