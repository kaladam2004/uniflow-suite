import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { RoleDashboard } from "@/components/dashboard/RoleDashboard";
import {
  Users,
  GraduationCap,
  Building2,
  TrendingUp,
  Award,
  DollarSign,
  BookOpen,
  BarChart3,
} from "lucide-react";

export default function RectorDashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();

  // Fetch rector-specific data
  const { data: stats } = useQuery({
    queryKey: ["rector-stats"],
    queryFn: async () => {
      const [
        { count: totalStudents },
        { count: totalTeachers },
        { count: totalFaculties },
        { data: contracts },
        { data: ratings }
      ] = await Promise.all([
        supabase.from("students").select("*", { count: "exact", head: true }),
        supabase.from("user_roles").select("*", { count: "exact", head: true }).eq("role", "teacher"),
        supabase.from("faculties").select("*", { count: "exact", head: true }),
        supabase.from("student_contracts").select("status, amount, paid_amount"),
        supabase.from("ratings").select("score").eq("kind", "R1")
      ]);

      const totalRevenue = contracts?.reduce((sum, c) => sum + (c.amount || 0), 0) || 0;
      const avgRating = ratings?.length ?
        ratings.reduce((sum, r) => sum + (r.score || 0), 0) / ratings.length : 0;

      return {
        totalStudents: totalStudents || 0,
        totalTeachers: totalTeachers || 0,
        totalFaculties: totalFaculties || 0,
        totalRevenue,
        avgRating: avgRating.toFixed(1)
      };
    }
  });

  const dashboardStats = [
    {
      title: t("dashboard.totalStudents"),
      value: stats?.totalStudents || 0,
      change: "+12% from last month",
      icon: Users,
      color: "text-blue-600"
    },
    {
      title: t("dashboard.totalTeachers"),
      value: stats?.totalTeachers || 0,
      change: "+2% from last month",
      icon: GraduationCap,
      color: "text-green-600"
    },
    {
      title: t("dashboard.totalFaculties"),
      value: stats?.totalFaculties || 0,
      icon: Building2,
      color: "text-purple-600"
    },
    {
      title: t("dashboard.totalRevenue"),
      value: `$${(stats?.totalRevenue || 0).toLocaleString()}`,
      change: "+8% from last month",
      icon: DollarSign,
      color: "text-yellow-600"
    }
  ];

  const quickActions = [
    {
      title: t("dashboard.viewReports"),
      description: t("dashboard.viewReportsDesc"),
      path: "/rector/audit-logs",
      icon: BarChart3
    },
    {
      title: t("dashboard.manageFaculties"),
      description: t("dashboard.manageFacultiesDesc"),
      path: "/rector/faculties",
      icon: Building2
    },
    {
      title: t("dashboard.academicCalendar"),
      description: t("dashboard.academicCalendarDesc"),
      path: "/rector/calendar",
      icon: BookOpen
    },
    {
      title: t("dashboard.financialReports"),
      description: t("dashboard.financialReportsDesc"),
      path: "/contracts",
      icon: DollarSign
    },
    {
      title: t("dashboard.qualityMetrics"),
      description: t("dashboard.qualityMetricsDesc"),
      path: "/ratings",
      icon: Award
    },
    {
      title: t("dashboard.systemSettings"),
      description: t("dashboard.systemSettingsDesc"),
      path: "/rector/profile",
      icon: TrendingUp
    }
  ];

  return (
    <RoleDashboard
      title={t("dashboard.rectorTitle")}
      stats={dashboardStats}
      quickActions={quickActions}
    />
  );
}