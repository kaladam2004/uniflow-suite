import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { RoleDashboard } from "@/components/dashboard/RoleDashboard";
import {
  Users,
  BookOpen,
  Award,
  TrendingUp,
  Calendar,
  FileText,
  Target,
  BarChart3,
} from "lucide-react";

export default function HeadOfDepartmentDashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();

  // Fetch head of department data
  const { data: stats } = useQuery({
    queryKey: ["head-of-department-stats"],
    queryFn: async () => {
      const { data: roles } = await supabase.from("user_roles").select("department_id").eq("user_id", user!.id).eq("role", "head_of_department").is("revoked_at", null);
      const departmentId = roles?.[0]?.department_id;

      if (!departmentId) return null;

      const [
        { count: departmentTeachers },
        { count: departmentSubjects },
        { data: departmentStudents },
        { data: curriculumReviews },
        { data: performanceMetrics }
      ] = await Promise.all([
        supabase.from("user_roles").select("*", { count: "exact", head: true }).eq("role", "teacher").eq("department_id", departmentId),
        supabase.from("subjects").select("*", { count: "exact", head: true }).eq("department_id", departmentId),
        supabase.from("students").select("id").eq("department_id", departmentId),
        supabase.from("curriculum_plans").select("*").eq("department_id", departmentId).eq("status", "draft"),
        supabase.from("department_performance").select("*").eq("department_id", departmentId)
      ]);

      return {
        departmentTeachers: departmentTeachers || 0,
        departmentSubjects: departmentSubjects || 0,
        departmentStudents: departmentStudents?.length || 0,
        curriculumReviews: curriculumReviews?.length || 0,
        avgPerformance: performanceMetrics?.[0]?.average_rating || 0
      };
    }
  });

  const dashboardStats = [
    {
      title: t("dashboard.departmentTeachers"),
      value: stats?.departmentTeachers || 0,
      icon: Users,
      color: "text-blue-600"
    },
    {
      title: t("dashboard.departmentSubjects"),
      value: stats?.departmentSubjects || 0,
      icon: BookOpen,
      color: "text-green-600"
    },
    {
      title: t("dashboard.departmentStudents"),
      value: stats?.departmentStudents || 0,
      icon: Award,
      color: "text-purple-600"
    },
    {
      title: t("dashboard.curriculumReviews"),
      value: stats?.curriculumReviews || 0,
      icon: FileText,
      color: "text-orange-600"
    }
  ];

  const quickActions = [
    {
      title: t("dashboard.manageTeachers"),
      description: t("dashboard.manageTeachersDesc"),
      path: "/department",
      icon: Users
    },
    {
      title: t("dashboard.curriculumManagement"),
      description: t("dashboard.curriculumManagementDesc"),
      path: "/syllabus",
      icon: BookOpen
    },
    {
      title: t("dashboard.performanceMonitoring"),
      description: t("dashboard.performanceMonitoringDesc"),
      path: "/ratings",
      icon: TrendingUp
    },
    {
      title: t("dashboard.schedulePlanning"),
      description: t("dashboard.schedulePlanningDesc"),
      path: "/schedule",
      icon: Calendar
    },
    {
      title: t("dashboard.qualityAssurance"),
      description: t("dashboard.qualityAssuranceDesc"),
      path: "/department",
      icon: Target
    },
    {
      title: t("dashboard.departmentReports"),
      description: t("dashboard.departmentReportsDesc"),
      path: "/department",
      icon: BarChart3
    }
  ];

  return (
    <RoleDashboard
      title={t("dashboard.headOfDepartmentTitle")}
      stats={dashboardStats}
      quickActions={quickActions}
    />
  );
}