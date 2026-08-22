import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  BookOpen, Users, Award, TrendingUp,
  FileText, Calculator, BarChart3,
  CheckCircle, ShieldCheck, Zap, Globe, Sparkles,
  ChevronRight, Calendar, ArrowUpRight, Plus, Settings,
  ClipboardList
} from "lucide-react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { cn } from "@/lib/utils";

export default function AcademicCouncilDashboard() {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const navigate = useNavigate();

  const { data: stats } = useQuery({
    queryKey: ["academic-council-stats-premium"],
    queryFn: async () => {
      const [
        { count: totalSubjects },
        { count: totalCurriculum },
        { data: ratings },
        { count: pendingSyllabi }
      ] = await Promise.all([
        supabase.from("subjects").select("*", { count: "exact", head: true }),
        supabase.from("curriculum_plans").select("*", { count: "exact", head: true }),
        supabase.from("ratings").select("score"),
        supabase.from("syllabi").select("*", { count: "exact", head: true }).eq("status", "submitted")
      ]);

      const avgRating = ratings?.length ?
        ratings.reduce((sum, r) => sum + (r.score || 0), 0) / ratings.length : 0;

      return {
        totalSubjects: totalSubjects || 0,
        totalCurriculum: totalCurriculum || 0,
        avgRating: avgRating.toFixed(1),
        pendingSyllabi: pendingSyllabi || 0
      };
    }
  });

  const cards = [
    { title: t('academicCouncil.statSubjects'), value: stats?.totalSubjects, icon: BookOpen, color: "from-indigo-600 to-violet-600", path: "/academic-council/subjects", subtitle: t('academicCouncil.statSubjectsSub') },
    { title: t('academicCouncil.statCurriculum'), value: stats?.totalCurriculum, icon: ClipboardList, color: "from-emerald-500 to-teal-600", path: "/academic-council/curriculum", subtitle: t('academicCouncil.statCurriculumSub') },
    { title: t('academicCouncil.statSyllabi'), value: stats?.pendingSyllabi, icon: ShieldCheck, color: "from-amber-500 to-orange-600", path: "/academic-council/syllabi", subtitle: t('academicCouncil.statSyllabiSub'), badge: stats?.pendingSyllabi > 0 ? stats.pendingSyllabi : null },
    { title: t('academicCouncil.statQuality'), value: `${stats?.avgRating ?? 0}%`, icon: Zap, color: "from-rose-500 to-pink-600", path: "/academic-council/results", subtitle: t('academicCouncil.statQualitySub') },
  ];

  return (
    <div className="space-y-10 pb-20">
      {/* ── Header Section ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.3em] text-indigo-500">
             <div className="w-8 h-[2px] bg-indigo-500" />
             {t('academicCouncil.portal')}
          </div>
          <h1 className="text-5xl font-black text-slate-900 tracking-tight leading-none">
            {t('academicCouncil.title')}
          </h1>
          <p className="text-slate-400 font-medium text-lg">
            {t('academicCouncil.subtitle')}
          </p>
        </div>

        <div className="flex items-center gap-4 bg-white/40 backdrop-blur-xl p-3 rounded-[30px] border border-white shadow-2xl shadow-slate-200/50">
          <div className="text-right px-4 border-r border-slate-100">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('academicCouncil.activeSession')}</p>
            <p className="text-sm font-black text-slate-800">{t('academicCouncil.currentSemester')}</p>
          </div>
          <Button onClick={() => navigate("/academic-council/calendar")} className="h-12 w-12 rounded-2xl bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-500/20 p-0">
            <Calendar className="h-5 w-5 text-white" />
          </Button>
        </div>
      </div>

      {/* ── Stats Grid ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {cards.map((card, i) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={card.title}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1, duration: 0.6 }}
            >
              <PremiumCard
                className="group h-56 cursor-pointer overflow-hidden border-none shadow-2xl shadow-slate-200/40"
                onClick={() => card.path && navigate(card.path)}
              >
                <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${card.color} opacity-0 group-hover:opacity-10 transition-all duration-700 rounded-full -mr-16 -mt-16 group-hover:scale-150`} />

                <div className="flex justify-between items-start mb-auto">
                  <div className="w-14 h-14 rounded-2xl bg-slate-50 flex items-center justify-center group-hover:scale-110 transition-transform duration-500">
                    <Icon className="h-6 w-6 text-slate-600 group-hover:text-indigo-600 transition-colors" />
                  </div>
                  {card.badge && (
                    <Badge className="bg-rose-500 text-white border-none rounded-full px-3 py-1 font-black animate-pulse">
                      {card.badge} {t('academicCouncil.newBadge')}
                    </Badge>
                  )}
                </div>

                <div className="space-y-1">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">{card.subtitle}</p>
                  <h3 className="text-4xl font-black text-slate-900 leading-none">{card.value ?? "..."}</h3>
                  <p className="text-sm font-bold text-slate-600 group-hover:text-indigo-600 transition-colors flex items-center gap-2">
                    {card.title}
                    <ArrowUpRight className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-all" />
                  </p>
                </div>
              </PremiumCard>
            </motion.div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* ── Main Operations ── */}
        <Card className="lg:col-span-2 p-10 rounded-[50px] border-white/60 bg-white/40 backdrop-blur-xl shadow-2xl shadow-slate-200/50 space-y-10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center">
                <Settings className="h-6 w-6 text-indigo-600" />
              </div>
              <h3 className="text-2xl font-black text-slate-900">{t('academicCouncil.educationMgmt')}</h3>
            </div>
            <Button variant="ghost" className="rounded-2xl font-bold text-indigo-600 hover:bg-indigo-50">
              {t('academicCouncil.allActions')} <ChevronRight className="ml-2 h-4 w-4" />
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <OperationItem
              title={t('academicCouncil.opSyllabus')}
              desc={t('academicCouncil.opSyllabusDesc')}
              icon={CheckCircle}
              color="indigo"
              onClick={() => navigate("/academic-council/syllabi")}
            />
            <OperationItem
              title={t('academicCouncil.opCurriculum')}
              desc={t('academicCouncil.opCurriculumDesc')}
              icon={FileText}
              color="emerald"
              onClick={() => navigate("/academic-council/curriculum")}
            />
            <OperationItem
              title={t('academicCouncil.opDeptRating')}
              desc={t('academicCouncil.opDeptRatingDesc')}
              icon={BarChart3}
              color="amber"
              onClick={() => navigate("/academic-council/results")}
            />
            <OperationItem
              title={t('academicCouncil.opAiSchedule')}
              desc={t('academicCouncil.opAiScheduleDesc')}
              icon={Sparkles}
              color="violet"
              onClick={() => navigate("/academic-council/calendar")}
            />
          </div>
        </Card>

        {/* ── AI Insights Panel ── */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="p-10 rounded-[50px] bg-gradient-to-br from-slate-900 to-indigo-950 text-white shadow-2xl relative overflow-hidden flex flex-col"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full -mr-32 -mt-32 blur-3xl" />
          <div className="relative z-10 flex-1">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/10">
                <Sparkles className="h-5 w-5 text-indigo-400" />
              </div>
              <span className="text-[10px] font-black uppercase tracking-[0.3em] text-indigo-300">{t('academicCouncil.aiAnalysisLabel')}</span>
            </div>

            <h3 className="text-3xl font-black mb-6 leading-tight">{t('academicCouncil.qualityReport')}</h3>

            <div className="space-y-6">
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-bold text-indigo-200">
                  <span>{t('academicCouncil.subjectMastery')}</span>
                  <span>{stats?.avgRating ?? 0}%</span>
                </div>
                <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-500" style={{ width: `${stats?.avgRating ?? 0}%` }} />
                </div>
              </div>

              <p className="text-indigo-100/60 text-sm leading-relaxed">
                {t('academicCouncil.aiInsightText')}
              </p>
            </div>
          </div>

          <Button className="w-full h-14 bg-white text-slate-900 hover:bg-slate-50 font-black rounded-[25px] shadow-xl relative z-10 mt-10">
             {t('academicCouncil.fullReport')} <ArrowUpRight className="ml-2 h-4 w-4" />
          </Button>
        </motion.div>
      </div>
    </div>
  );
}

function OperationItem({ title, desc, icon: Icon, color, onClick }: any) {
  const colors: any = {
    indigo: "bg-indigo-50 text-indigo-600 hover:bg-indigo-600 hover:text-white",
    emerald: "bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white",
    amber: "bg-amber-50 text-amber-600 hover:bg-amber-600 hover:text-white",
    violet: "bg-violet-50 text-violet-600 hover:bg-violet-600 hover:text-white",
  };

  return (
    <div
      onClick={onClick}
      className="group p-6 rounded-[35px] bg-slate-50 border border-slate-100 hover:border-white hover:bg-white hover:shadow-2xl hover:shadow-slate-200/50 transition-all cursor-pointer"
    >
      <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center mb-6 transition-all duration-500", colors[color])}>
        <Icon className="h-6 w-6" />
      </div>
      <h4 className="text-lg font-black text-slate-800 mb-2 group-hover:text-indigo-600 transition-colors">{title}</h4>
      <p className="text-xs font-medium text-slate-400 leading-relaxed">{desc}</p>
    </div>
  );
}
