import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { RoleDashboard } from "@/components/dashboard/RoleDashboard";
import {
  BookOpen,
  Users,
  FileText,
  Calendar,
  Award,
  MessageSquare,
  CheckCircle,
  Clock,
} from "lucide-react";

export default function TeacherDashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();

  // Fetch teacher data
  const { data: stats } = useQuery({
    queryKey: ["teacher-stats"],
    queryFn: async () => {
      const [
        { count: totalSubjects },
        { data: activeGroups },
        { data: pendingHomework },
        { data: upcomingLessons },
        { data: studentCount }
      ] = await Promise.all([
        supabase.from("teacher_subjects").select("*", { count: "exact", head: true }).eq("teacher_id", user!.id),
        supabase.from("teacher_subjects").select("group:groups(*)").eq("teacher_id", user!.id),
        supabase.from("homework").select("*").eq("teacher_id", user!.id).eq("status", "published"),
        supabase.from("schedule").select("*").eq("teacher_id", user!.id).gte("date", new Date().toISOString().split('T')[0]).order("date").limit(5),
        supabase.from("teacher_subjects").select("group:groups(students(count))").eq("teacher_id", user!.id)
      ]);

      const totalStudents = studentCount?.reduce((sum, ts) => sum + (ts.group?.students?.[0]?.count || 0), 0) || 0;

      return {
        totalSubjects: totalSubjects || 0,
        activeGroups: activeGroups?.length || 0,
        pendingHomework: pendingHomework?.length || 0,
        upcomingLessons: upcomingLessons?.length || 0,
        totalStudents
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
      title: t("dashboard.activeGroups"),
      value: stats?.activeGroups || 0,
      icon: Users,
      color: "text-green-600"
    },
    {
      title: t("dashboard.pendingHomework"),
      value: stats?.pendingHomework || 0,
      icon: FileText,
      color: "text-orange-600"
    },
    {
      title: t("dashboard.totalStudents"),
      value: stats?.totalStudents || 0,
      icon: Award,
      color: "text-purple-600"
    }
  ];

  const quickActions = [
    {
      title: t("dashboard.manageSubjects"),
      description: t("dashboard.manageSubjectsDesc"),
      path: "/my-courses",
      icon: BookOpen
    },
    {
      title: t("dashboard.gradeHomework"),
      description: t("dashboard.gradeHomeworkDesc"),
      path: "/homework",
      icon: FileText
    },
    {
      title: t("dashboard.viewSchedule"),
      description: t("dashboard.viewScheduleDesc"),
      path: "/schedule",
      icon: Calendar
    },
    {
      title: t("dashboard.studentProgress"),
      description: t("dashboard.studentProgressDesc"),
      path: "/journal",
      icon: Users
    },
    {
      title: t("dashboard.communication"),
      description: t("dashboard.communicationDesc"),
      path: "/announcements",
      icon: MessageSquare
    },
    {
      title: t("dashboard.examManagement"),
      description: t("dashboard.examManagementDesc"),
      path: "/exams",
      icon: CheckCircle
    }
  ];

  return (
    <RoleDashboard
      title={t("dashboard.teacherTitle")}
      stats={dashboardStats}
      quickActions={quickActions}
    />
  );
}