import { Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { SmartLayout } from "@/components/smart/SmartLayout";
import { AppLayout } from "@/components/layout/AppLayout";

/**
 * Picks the correct shell based on the current user's primary role.
 *
 * - Super admin → Navy Smart Shell with Super Admin sidebar
 * - Rector → Navy Smart Shell with Rector sidebar
 * - Everyone else → legacy AppLayout (until each role gets its own shell)
 *
 * This way "/admin/faculties", "/journal", "/exams" etc. always render inside
 * the role-specific shell instead of jumping to the old gradient layout.
 */
export function RoleAwareLayout() {
  const { primaryRole } = useAuth();
  const location = useLocation();

  // Page title derived from current pathname (kept simple — pages set their own H1 inside)
  const titleMap: Record<string, { title: string; subtitle?: string }> = {
    "/admin/users": { title: "Идоракунии корбарон", subtitle: "Ҳамаи корбарони система" },
    "/admin/roles": { title: "Роли корбарон", subtitle: "Тақсими нақшҳо" },
    "/admin/faculties": { title: "Факултетҳо", subtitle: "Сохтори ташкилотӣ" },
    "/admin/departments": { title: "Кафедраҳо", subtitle: "Кафедраҳои донишгоҳ" },
    "/admin/groups": { title: "Гурӯҳҳо", subtitle: "Гурӯҳҳои таълимӣ" },
    "/admin/classrooms": { title: "Аудиторияҳо" },
    "/admin/subjects": { title: "Фанҳо" },
    "/admin/curriculum": { title: "Нақшаҳои таълимӣ" },
    "/admin/calendar": { title: "Тақвими таълим" },
    "/admin/audit-logs": { title: "Audit Logs", subtitle: "Журнали тағйирот" },
    "/admin/settings": { title: "Танзимот" },
    "/admin/approval-inbox": { title: "Тасдиқҳо" },
    "/syllabus": { title: "Силлабусҳо" },
    "/homework": { title: "Вазифаҳои хонагӣ" },
    "/journal": { title: "Журнали электронӣ" },
    "/schedule": { title: "Ҷадвали дарсҳо" },
    "/exams": { title: "Имтиҳонҳо" },
    "/results": { title: "Натиҷаҳо" },
    "/contracts": { title: "Шартномаҳо" },
    "/library": { title: "Китобхона" },
    "/dormitory": { title: "Хобгоҳ" },
    "/announcements": { title: "Эълонҳо" },
    "/students": { title: "Донишҷӯён" },
    "/transcript": { title: "Транскрипт" },
    "/rating-periods": { title: "Давраҳои баҳогузорӣ" },
    "/profile": { title: "Профили ман" },
    "/notifications": { title: "Огоҳиҳо" },
  };

  const meta = titleMap[location.pathname];

  if (primaryRole === "super_admin") {
    return <SmartLayout role="super_admin" pageTitle={meta?.title} pageSubtitle={meta?.subtitle} />;
  }
  if (primaryRole === "rector") {
    return <SmartLayout role="rector" pageTitle={meta?.title} pageSubtitle={meta?.subtitle} />;
  }
  if (primaryRole === "dean") {
    return <SmartLayout role="dean" pageTitle={meta?.title} pageSubtitle={meta?.subtitle} />;
  }
  if (primaryRole === "vice_dean") {
    return <SmartLayout role="vice_dean" pageTitle={meta?.title} pageSubtitle={meta?.subtitle} />;
  }
  if (primaryRole === "head_of_department") {
    return <SmartLayout role="head_of_department" pageTitle={meta?.title} pageSubtitle={meta?.subtitle} />;
  }
  if (primaryRole === "teacher") {
    return <SmartLayout role="teacher" pageTitle={meta?.title} pageSubtitle={meta?.subtitle} />;
  }
  if (primaryRole === "curator") {
    return <SmartLayout role="curator" pageTitle={meta?.title} pageSubtitle={meta?.subtitle} />;
  }
  if (primaryRole === "student") {
    return <SmartLayout role="student" pageTitle={meta?.title} pageSubtitle={meta?.subtitle} />;
  }
  if (primaryRole === "parent") {
    return <SmartLayout role="parent" pageTitle={meta?.title} pageSubtitle={meta?.subtitle} />;
  }
  if (primaryRole === "registrar") {
    return <SmartLayout role="registrar" pageTitle={meta?.title} pageSubtitle={meta?.subtitle} />;
  }
  if (primaryRole === "librarian") {
    return <SmartLayout role="librarian" pageTitle={meta?.title} pageSubtitle={meta?.subtitle} />;
  }
  if (primaryRole === "dormitory_manager") {
    return <SmartLayout role="dormitory_manager" pageTitle={meta?.title} pageSubtitle={meta?.subtitle} />;
  }
  if (primaryRole === "exam_manager") {
    return <SmartLayout role="exam_manager" pageTitle={meta?.title} pageSubtitle={meta?.subtitle} />;
  }
  if (primaryRole === "test_center_admin") {
    return <SmartLayout role="test_center_admin" pageTitle={meta?.title} pageSubtitle={meta?.subtitle} />;
  }
  if (primaryRole === "academic_council") {
    return <SmartLayout role="academic_council" pageTitle={meta?.title} pageSubtitle={meta?.subtitle} />;
  }

  return <AppLayout />;
}
