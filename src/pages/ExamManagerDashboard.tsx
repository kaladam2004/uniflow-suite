import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { RoleDashboard } from "@/components/dashboard/RoleDashboard";
import {
  TestTube,
  Users,
  FileText,
  AlertCircle,
  CheckCircle,
  BarChart3,
  Calendar,
  Award,
} from "lucide-react";

export default function ExamManagerDashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();

  // Fetch exam manager data
  const { data: stats } = useQuery({
    queryKey: ["exam-manager-stats"],
    queryFn: async () => {
      const [
        { count: totalExams },
        { data: upcomingExams },
        { data: completedExams },
        { data: nbRecords },
        { data: examResults }
      ] = await Promise.all([
        supabase.from("exams").select("*", { count: "exact", head: true }),
        supabase.from("exams").select("*").gte("exam_date", new Date().toISOString().split('T')[0]).order("exam_date").limit(5),
        supabase.from("exam_results").select("*"),
        supabase.from("nb_records").select("*").eq("is_nb", true),
        supabase.from("exam_results").select("score").not("score", "is", null)
      ]);

      const avgScore = examResults?.length ?
        examResults.reduce((sum, r) => sum + (r.score || 0), 0) / examResults.length : 0;

      return {
        totalExams: totalExams || 0,
        upcomingExams: upcomingExams?.length || 0,
        completedExams: examResults?.length || 0,
        nbStudents: nbRecords?.length || 0,
        avgScore: avgScore.toFixed(1)
      };
    }
  });

  const dashboardStats = [
    {
      title: t("dashboard.totalExams"),
      value: stats?.totalExams || 0,
      icon: TestTube,
      color: "text-blue-600"
    },
    {
      title: t("dashboard.upcomingExams"),
      value: stats?.upcomingExams || 0,
      icon: Calendar,
      color: "text-orange-600"
    },
    {
      title: t("dashboard.completedExams"),
      value: stats?.completedExams || 0,
      icon: CheckCircle,
      color: "text-green-600"
    },
    {
      title: t("dashboard.nbStudents"),
      value: stats?.nbStudents || 0,
      icon: AlertCircle,
      color: "text-red-600"
    }
  ];

  const quickActions = [
    {
      title: t("dashboard.manageExams"),
      description: t("dashboard.manageExamsDesc"),
      path: "/exams",
      icon: TestTube
    },
    {
      title: t("dashboard.examResults"),
      description: t("dashboard.examResultsDesc"),
      path: "/results",
      icon: FileText
    },
    {
      title: t("dashboard.nbManagement"),
      description: t("dashboard.nbManagementDesc"),
      path: "/students",
      icon: AlertCircle
    },
    {
      title: t("dashboard.examReports"),
      description: t("dashboard.examReportsDesc"),
      path: "/results",
      icon: BarChart3
    },
    {
      title: t("dashboard.examSchedule"),
      description: t("dashboard.examScheduleDesc"),
      path: "/schedule",
      icon: Calendar
    },
    {
      title: t("dashboard.performanceAnalytics"),
      description: t("dashboard.performanceAnalyticsDesc"),
      path: "/ratings",
      icon: Award
    }
  ];

  return (
    <RoleDashboard
      title={t("dashboard.examManagerTitle")}
      stats={dashboardStats}
      quickActions={quickActions}
    />
  );
}