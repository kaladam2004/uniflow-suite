import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { RoleDashboard } from "@/components/dashboard/RoleDashboard";
import {
  BookOpen,
  Users,
  Award,
  TrendingUp,
  FileText,
  Calculator,
  BarChart3,
  CheckCircle,
} from "lucide-react";

export default function AcademicCouncilDashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();

  // Fetch academic council data
  const { data: stats } = useQuery({
    queryKey: ["academic-council-stats"],
    queryFn: async () => {
      const [
        { count: totalSubjects },
        { count: totalCurriculum },
        { data: ratings },
        { data: ratingPeriods }
      ] = await Promise.all([
        supabase.from("subjects").select("*", { count: "exact", head: true }),
        supabase.from("curriculum_plans").select("*", { count: "exact", head: true }),
        supabase.from("ratings").select("score, kind"),
        supabase.from("rating_periods").select("id").eq("status", "active")
      ]);

      const avgRating = ratings?.length ?
        ratings.reduce((sum, r) => sum + (r.score || 0), 0) / ratings.length : 0;

      return {
        totalSubjects: totalSubjects || 0,
        totalCurriculum: totalCurriculum || 0,
        avgRating: avgRating.toFixed(1),
        activeRatingPeriods: ratingPeriods?.length || 0
      };
    }
  });

  const dashboardStats = [
    {
      title: t("dashboard.totalSubjects"),
      value: stats?.totalSubjects || 0,
      icon: BookOpen,
      color: "text-blue-600"
    },
    {
      title: t("dashboard.curriculumPlans"),
      value: stats?.totalCurriculum || 0,
      icon: FileText,
      color: "text-green-600"
    },
    {
      title: t("dashboard.averageRating"),
      value: stats?.avgRating || "0.0",
      change: "Academic performance",
      icon: Award,
      color: "text-yellow-600"
    },
    {
      title: t("dashboard.activeRatingPeriods"),
      value: stats?.activeRatingPeriods || 0,
      icon: Calculator,
      color: "text-purple-600"
    }
  ];

  const quickActions = [
    {
      title: t("dashboard.manageSubjects"),
      description: t("dashboard.manageSubjectsDesc"),
      path: "/admin/subjects",
      icon: BookOpen
    },
    {
      title: t("dashboard.curriculumPlanning"),
      description: t("dashboard.curriculumPlanningDesc"),
      path: "/admin/curriculum",
      icon: FileText
    },
    {
      title: t("dashboard.ratingPeriods"),
      description: t("dashboard.ratingPeriodsDesc"),
      path: "/rating-periods",
      icon: Calculator
    },
    {
      title: t("dashboard.academicReports"),
      description: t("dashboard.academicReportsDesc"),
      path: "/ratings",
      icon: BarChart3
    },
    {
      title: t("dashboard.qualityAssurance"),
      description: t("dashboard.qualityAssuranceDesc"),
      path: "/ratings",
      icon: CheckCircle
    },
    {
      title: t("dashboard.academicAnalytics"),
      description: t("dashboard.academicAnalyticsDesc"),
      path: "/results",
      icon: TrendingUp
    }
  ];

  return (
    <RoleDashboard
      title={t("dashboard.academicCouncilTitle")}
      stats={dashboardStats}
      quickActions={quickActions}
    />
  );
}