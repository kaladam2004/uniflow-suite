import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { RoleDashboard } from "@/components/dashboard/RoleDashboard";
import {
  User,
  BookOpen,
  DollarSign,
  Calendar,
  MessageSquare,
  Award,
  AlertTriangle,
  TrendingUp,
} from "lucide-react";

export default function ParentDashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();

  // Fetch parent data
  const { data: stats } = useQuery({
    queryKey: ["parent-stats"],
    queryFn: async () => {
      const [
        { data: children },
        { data: pendingPayments },
        { data: upcomingExams },
        { data: recentGrades },
        { data: announcements }
      ] = await Promise.all([
        supabase.from("parent_students").select("student:students(*)").eq("parent_id", user!.id),
        supabase.from("parent_students").select("student:students(contract_status)").eq("parent_id", user!.id).eq("contract_status", "pending"),
        supabase.from("exams").select("*").in("group_id", []).gte("exam_date", new Date().toISOString().split('T')[0]).order("exam_date").limit(5), // Need to get children's group IDs
        supabase.from("grades").select("*").in("student_id", []).order("created_at", { ascending: false }).limit(10), // Need to get children's IDs
        supabase.from("announcements").select("*").eq("target_role", "parent").eq("is_published", true).order("created_at", { ascending: false }).limit(5)
      ]);

      return {
        childrenCount: children?.length || 0,
        pendingPayments: pendingPayments?.length || 0,
        upcomingExams: upcomingExams?.length || 0,
        recentGrades: recentGrades?.length || 0,
        announcements: announcements?.length || 0
      };
    }
  });

  const dashboardStats = [
    {
      title: t("dashboard.childrenCount"),
      value: stats?.childrenCount || 0,
      icon: User,
      color: "text-blue-600"
    },
    {
      title: t("dashboard.pendingPayments"),
      value: stats?.pendingPayments || 0,
      icon: DollarSign,
      color: "text-red-600"
    },
    {
      title: t("dashboard.upcomingExams"),
      value: stats?.upcomingExams || 0,
      icon: Calendar,
      color: "text-orange-600"
    },
    {
      title: t("dashboard.recentActivity"),
      value: (stats?.recentGrades || 0) + (stats?.announcements || 0),
      icon: MessageSquare,
      color: "text-green-600"
    }
  ];

  const quickActions = [
    {
      title: t("dashboard.viewChildren"),
      description: t("dashboard.viewChildrenDesc"),
      path: "/parent",
      icon: User
    },
    {
      title: t("dashboard.paymentHistory"),
      description: t("dashboard.paymentHistoryDesc"),
      path: "/parent",
      icon: DollarSign
    },
    {
      title: t("dashboard.academicProgress"),
      description: t("dashboard.academicProgressDesc"),
      path: "/parent",
      icon: BookOpen
    },
    {
      title: t("dashboard.examSchedule"),
      description: t("dashboard.examScheduleDesc"),
      path: "/exams",
      icon: Calendar
    },
    {
      title: t("dashboard.contactTeachers"),
      description: t("dashboard.contactTeachersDesc"),
      path: "/announcements",
      icon: MessageSquare
    },
    {
      title: t("dashboard.performanceReports"),
      description: t("dashboard.performanceReportsDesc"),
      path: "/ratings",
      icon: TrendingUp
    }
  ];

  return (
    <RoleDashboard
      title={t("dashboard.parentTitle")}
      stats={dashboardStats}
      quickActions={quickActions}
    />
  );
}