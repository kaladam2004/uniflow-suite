import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { RoleDashboard } from "@/components/dashboard/RoleDashboard";
import {
  Book,
  Users,
  Clock,
  AlertTriangle,
  CheckCircle,
  FileText,
  Calendar,
  TrendingUp,
} from "lucide-react";

export default function LibrarianDashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();

  // Fetch librarian data
  const { data: stats } = useQuery({
    queryKey: ["librarian-stats"],
    queryFn: async () => {
      const [
        { count: totalBooks },
        { data: borrowedBooks },
        { data: overdueBooks },
        { data: pendingRequests },
        { data: activeMembers }
      ] = await Promise.all([
        supabase.from("library_books").select("*", { count: "exact", head: true }),
        supabase.from("library_borrowings").select("*").eq("status", "borrowed"),
        supabase.from("library_borrowings").select("*").eq("status", "overdue"),
        supabase.from("library_requests").select("*").eq("status", "pending"),
        supabase.from("library_members").select("*").eq("status", "active")
      ]);

      return {
        totalBooks: totalBooks || 0,
        borrowedBooks: borrowedBooks?.length || 0,
        overdueBooks: overdueBooks?.length || 0,
        pendingRequests: pendingRequests?.length || 0,
        activeMembers: activeMembers?.length || 0
      };
    }
  });

  const dashboardStats = [
    {
      title: t("dashboard.totalBooks"),
      value: stats?.totalBooks || 0,
      icon: Book,
      color: "text-blue-600"
    },
    {
      title: t("dashboard.borrowedBooks"),
      value: stats?.borrowedBooks || 0,
      icon: Clock,
      color: "text-orange-600"
    },
    {
      title: t("dashboard.overdueBooks"),
      value: stats?.overdueBooks || 0,
      icon: AlertTriangle,
      color: "text-red-600"
    },
    {
      title: t("dashboard.activeMembers"),
      value: stats?.activeMembers || 0,
      icon: Users,
      color: "text-green-600"
    }
  ];

  const quickActions = [
    {
      title: t("dashboard.manageBooks"),
      description: t("dashboard.manageBooksDesc"),
      path: "/library",
      icon: Book
    },
    {
      title: t("dashboard.borrowingManagement"),
      description: t("dashboard.borrowingManagementDesc"),
      path: "/library",
      icon: Clock
    },
    {
      title: t("dashboard.handleRequests"),
      description: t("dashboard.handleRequestsDesc"),
      path: "/library",
      icon: FileText
    },
    {
      title: t("dashboard.overdueManagement"),
      description: t("dashboard.overdueManagementDesc"),
      path: "/library",
      icon: AlertTriangle
    },
    {
      title: t("dashboard.libraryReports"),
      description: t("dashboard.libraryReportsDesc"),
      path: "/library",
      icon: TrendingUp
    },
    {
      title: t("dashboard.scheduleEvents"),
      description: t("dashboard.scheduleEventsDesc"),
      path: "/library",
      icon: Calendar
    }
  ];

  return (
    <RoleDashboard
      title={t("dashboard.librarianTitle")}
      stats={dashboardStats}
      quickActions={quickActions}
    />
  );
}