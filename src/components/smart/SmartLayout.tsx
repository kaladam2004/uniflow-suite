import { Outlet } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { SmartShell, type SmartSidebarItem } from "@/components/smart";
import i18n from "@/i18n";
import { RECTOR_NAV } from "@/pages/rector/_rectorNav";
import { DEAN_NAV } from "@/pages/dean/_deanNav";
import { VICE_DEAN_NAV } from "@/pages/vice-dean/_viceDeanNav";
import { HOD_NAV } from "@/pages/head-of-department/_hodNav";
import { TEACHER_NAV } from "@/pages/teacher/_teacherNav";
import { CURATOR_NAV } from "@/pages/curator/_curatorNav";
import { STUDENT_NAV } from "@/pages/student/_studentNav";
import { PARENT_NAV } from "@/pages/parent/_parentNav";
import { REGISTRAR_NAV } from "@/pages/registrar/_registrarNav";
import { LIBRARIAN_NAV } from "@/pages/librarian/_librarianNav";
import { DORMITORY_NAV } from "@/pages/dormitory/_dormitoryNav";
import { EXAM_MANAGER_NAV } from "@/pages/exam-manager/_examManagerNav";
import { TEST_CENTER_NAV } from "@/pages/test-center/_testCenterNav";
import { ACADEMIC_COUNCIL_NAV } from "@/pages/academic-council/_academicCouncilNav";

import {
  LayoutDashboard,
  Users,
  Network,
  Building2,
  GraduationCap,
  Users2,
  Presentation,
  BookOpen,
  ClipboardList,
  FileText,
  ScrollText,
  CalendarDays,
  Award,
  Megaphone,
  History,
  Settings as SettingsIcon,
  BookMarked,
  Home as HomeIcon,
  GanttChartSquare,
  Receipt,
  Download,
  Sparkles,
  Star,
  Shield,
  ClipboardCheck,
} from "lucide-react";

const SUPER_ADMIN_NAV: SmartSidebarItem[] = [
  { to: "/super-admin", label: "Панели асосӣ", labelRu: "Главная панель", icon: LayoutDashboard, end: true, group: "Асосӣ", groupRu: "Главное" },

  { to: "/super-admin/users", label: "Корбарон", labelRu: "Пользователи", icon: Users, group: "Идоракунӣ", groupRu: "Управление" },
  { to: "/super-admin/roles", label: "Нақшҳо ва иҷозатҳо", labelRu: "Роли и права", icon: Shield, group: "Идоракунӣ", groupRu: "Управление" },
  { to: "/super-admin/faculties", label: "Факултетҳо", labelRu: "Факультеты", icon: Building2, group: "Идоракунӣ", groupRu: "Управление" },
  { to: "/super-admin/departments", label: "Кафедраҳо", labelRu: "Кафедры", icon: GraduationCap, group: "Идоракунӣ", groupRu: "Управление" },
  { to: "/super-admin/groups", label: "Гурӯҳҳо", labelRu: "Группы", icon: Users2, group: "Идоракунӣ", groupRu: "Управление" },
  { to: "/super-admin/students", label: "Донишҷӯён", labelRu: "Студенты", icon: GraduationCap, group: "Идоракунӣ", groupRu: "Управление" },
  { to: "/super-admin/classrooms", label: "Аудиторияҳо", labelRu: "Аудитории", icon: Presentation, group: "Идоракунӣ", groupRu: "Управление" },

  { to: "/super-admin/subjects", label: "Фанҳо", labelRu: "Дисциплины", icon: BookOpen, group: "Таълим", groupRu: "Учёба" },
  { to: "/super-admin/curriculum", label: "Нақшаи таълим", labelRu: "Учебный план", icon: ClipboardList, group: "Таълим", groupRu: "Учёба" },
  { to: "/super-admin/syllabus", label: "Силлабусҳо", labelRu: "Силлабусы", icon: FileText, group: "Таълим", groupRu: "Учёба" },
  { to: "/super-admin/schedule", label: "Ҷадвал", labelRu: "Расписание", icon: CalendarDays, group: "Таълим", groupRu: "Учёба" },
  { to: "/super-admin/journal", label: "Журнал", labelRu: "Журнал", icon: ScrollText, group: "Таълим", groupRu: "Учёба" },
  { to: "/super-admin/ratings", label: "Рейтингҳо", labelRu: "Рейтинги", icon: Star, group: "Таълим", groupRu: "Учёба" },
  { to: "/super-admin/exams", label: "Имтиҳонҳо", labelRu: "Экзамены", icon: GanttChartSquare, group: "Таълим", groupRu: "Учёба" },
  { to: "/super-admin/results", label: "Натиҷаҳо", labelRu: "Результаты", icon: Award, group: "Таълим", groupRu: "Учёба" },
  { to: "/super-admin/rating-periods", label: "Давраҳои рейтинг", labelRu: "Рейтинговые периоды", icon: ClipboardCheck, group: "Таълим", groupRu: "Учёба" },

  { to: "/super-admin/contracts", label: "Шартномаҳо", labelRu: "Договоры", icon: Receipt, group: "Модулҳо", groupRu: "Модули" },
  { to: "/super-admin/library", label: "Китобхона", labelRu: "Библиотека", icon: BookMarked, group: "Модулҳо", groupRu: "Модули" },
  { to: "/super-admin/dormitory", label: "Хобгоҳ", labelRu: "Общежитие", icon: HomeIcon, group: "Модулҳо", groupRu: "Модули" },
  { to: "/super-admin/announcements", label: "Эълонҳо", labelRu: "Объявления", icon: Megaphone, group: "Модулҳо", groupRu: "Модули" },

  { to: "/super-admin/audit-logs", label: "Audit Logs", labelRu: "Журнал аудита", icon: History, group: "Система", groupRu: "Система" },
  { to: "/super-admin/calendar", label: "Тақвими таълим", labelRu: "Учебный календарь", icon: CalendarDays, group: "Система", groupRu: "Система" },
  { to: "/super-admin/approvals", label: "Тасдиқҳо", labelRu: "Утверждения", icon: ClipboardList, group: "Система", groupRu: "Система" },
  { to: "/super-admin/import-export", label: "Маркази мубодилаи маълумот", labelRu: "Центр обмена данными", icon: Download, group: "Система", groupRu: "Система" },
  { to: "/super-admin/ai-settings", label: "Маркази амалиёти AI", labelRu: "Центр AI-операций", icon: Sparkles, group: "Система", groupRu: "Система" },
  { to: "/super-admin/settings", label: "Маркази идораи система", labelRu: "Центр управления системой", icon: SettingsIcon, group: "Система", groupRu: "Система" },
];

/**
 * Smart shell layout for Rector and Super Admin.
 * Wraps every inner page (faculties, journal, settings, etc.) with the Navy
 * sidebar so the user never sees the legacy AppLayout.
 */
type SmartRole =
  | "rector"
  | "super_admin"
  | "dean"
  | "vice_dean"
  | "head_of_department"
  | "teacher"
  | "curator"
  | "student"
  | "parent"
  | "registrar"
  | "librarian"
  | "dormitory_manager"
  | "exam_manager"
  | "test_center_admin"
  | "academic_council";

const ROLE_CONFIG: Record<
  SmartRole,
  {
    brand: string;
    roleLabel: string; roleLabelRu: string;
    items: SmartSidebarItem[];
    defaultTitle: string; defaultTitleRu: string;
    defaultSubtitle: string; defaultSubtitleRu: string;
  }
> = {
  rector: {
    brand: "SMART UMS",
    roleLabel: "Ректори донишгоҳ", roleLabelRu: "Ректор",
    items: RECTOR_NAV,
    defaultTitle: "Ректорат", defaultTitleRu: "Ректорат",
    defaultSubtitle: "Идоракунии стратегии донишгоҳ", defaultSubtitleRu: "Стратегическое управление вузом",
  },
  super_admin: {
    brand: "SMART UMS",
    roleLabel: "Супер Администратор", roleLabelRu: "Суперадмин",
    items: SUPER_ADMIN_NAV,
    defaultTitle: "Супер Администратор", defaultTitleRu: "Суперадмин",
    defaultSubtitle: "Идоракунии умумии система", defaultSubtitleRu: "Общее управление системой",
  },
  dean: {
    brand: "SMART UMS",
    roleLabel: "Декани факултет", roleLabelRu: "Декан",
    items: DEAN_NAV,
    defaultTitle: "Деканат", defaultTitleRu: "Деканат",
    defaultSubtitle: "Идоракунии факултет", defaultSubtitleRu: "Управление факультетом",
  },
  vice_dean: {
    brand: "SMART UMS",
    roleLabel: "Муовини декан", roleLabelRu: "Зам. декана",
    items: VICE_DEAN_NAV,
    defaultTitle: "Муовини декан", defaultTitleRu: "Зам. декана",
    defaultSubtitle: "Назорат ва тасдиқҳои факултет", defaultSubtitleRu: "Контроль и утверждения факультета",
  },
  head_of_department: {
    brand: "SMART UMS",
    roleLabel: "Мудири кафедра", roleLabelRu: "Зав. кафедрой",
    items: HOD_NAV,
    defaultTitle: "Кафедра", defaultTitleRu: "Кафедра",
    defaultSubtitle: "Идоракунии кадрҳо ва силлабусҳо", defaultSubtitleRu: "Управление кадрами и силлабусами",
  },
  teacher: {
    brand: "SMART UMS",
    roleLabel: "Омӯзгор", roleLabelRu: "Преподаватель",
    items: TEACHER_NAV,
    defaultTitle: "Кабинети омӯзгор", defaultTitleRu: "Кабинет преподавателя",
    defaultSubtitle: "Дарсҳо, журнал ва натиҷаҳо", defaultSubtitleRu: "Занятия, журнал и результаты",
  },
  curator: {
    brand: "SMART UMS",
    roleLabel: "Куратори гурӯҳ", roleLabelRu: "Куратор",
    items: CURATOR_NAV,
    defaultTitle: "Панели куратор", defaultTitleRu: "Панель куратора",
    defaultSubtitle: "Назорати гурӯҳ ва донишҷӯён", defaultSubtitleRu: "Наблюдение за группой и студентами",
  },
  student: {
    brand: "SMART UMS",
    roleLabel: "Донишҷӯ", roleLabelRu: "Студент",
    items: STUDENT_NAV,
    defaultTitle: "Кабинети донишҷӯ", defaultTitleRu: "Кабинет студента",
    defaultSubtitle: "Дарсҳо, баҳоҳо ва шартнома", defaultSubtitleRu: "Занятия, оценки и договор",
  },
  parent: {
    brand: "SMART UMS",
    roleLabel: "Волидайн", roleLabelRu: "Родитель",
    items: PARENT_NAV,
    defaultTitle: "Кабинети волидайн", defaultTitleRu: "Кабинет родителя",
    defaultSubtitle: "Назорати таҳсили фарзанд", defaultSubtitleRu: "Контроль успеваемости ребёнка",
  },
  registrar: {
    brand: "SMART UMS",
    roleLabel: "Корманди дафтари сабт", roleLabelRu: "Регистратор",
    items: REGISTRAR_NAV,
    defaultTitle: "Дафтари сабт", defaultTitleRu: "Регистратура",
    defaultSubtitle: "Идораи донишҷӯён ва фармонҳо", defaultSubtitleRu: "Управление студентами и приказами",
  },
  librarian: {
    brand: "SMART UMS",
    roleLabel: "Китобдор", roleLabelRu: "Библиотекарь",
    items: LIBRARIAN_NAV,
    defaultTitle: "Китобхона", defaultTitleRu: "Библиотека",
    defaultSubtitle: "Идораи китобхона ва қарзҳо", defaultSubtitleRu: "Управление библиотекой",
  },
  dormitory_manager: {
    brand: "SMART UMS",
    roleLabel: "Мудири хобгоҳ", roleLabelRu: "Комендант",
    items: DORMITORY_NAV,
    defaultTitle: "Хобгоҳ", defaultTitleRu: "Общежитие",
    defaultSubtitle: "Идораи хобгоҳ ва сокинон", defaultSubtitleRu: "Управление общежитием",
  },
  exam_manager: {
    brand: "SMART UMS",
    roleLabel: "Мудири имтиҳонот", roleLabelRu: "Менеджер экзаменов",
    items: EXAM_MANAGER_NAV,
    defaultTitle: "Идораи имтиҳонот", defaultTitleRu: "Управление экзаменами",
    defaultSubtitle: "Сесияҳо, ҷадвал, натиҷаҳо", defaultSubtitleRu: "Сессии, расписание, результаты",
  },
  test_center_admin: {
    brand: "SMART UMS",
    roleLabel: "Маъмури маркази тестҳо", roleLabelRu: "Тест-центр",
    items: TEST_CENTER_NAV,
    defaultTitle: "Маркази тестҳо", defaultTitleRu: "Тест-центр",
    defaultSubtitle: "AI Quiz ва базаи тестҳо", defaultSubtitleRu: "AI Quiz и база тестов",
  },
  academic_council: {
    brand: "SMART UMS",
    roleLabel: "Шӯрои илмӣ", roleLabelRu: "Учёный совет",
    items: ACADEMIC_COUNCIL_NAV,
    defaultTitle: "Шӯрои илмӣ", defaultTitleRu: "Учёный совет",
    defaultSubtitle: "Назорати таълим ва силлабусҳо", defaultSubtitleRu: "Контроль образования и силлабусов",
  },
};

export function SmartLayout({
  role,
  pageTitle,
  pageSubtitle,
}: {
  role: SmartRole;
  pageTitle?: string;
  pageSubtitle?: string;
}) {
  const { profile, user } = useAuth();
  const userName =
    [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") ||
    user?.email ||
    "—";

  const config = ROLE_CONFIG[role];
  const isRu = i18n.language === "ru";

  return (
    <div data-role-theme={role} className="min-h-screen bg-background">
      <SmartShell
        brand={config.brand}
        user={{
          name: userName,
          role: isRu ? config.roleLabelRu : config.roleLabel,
          avatarUrl: profile?.avatar_url,
        }}
        items={config.items}
        pageTitle={pageTitle ?? (isRu ? config.defaultTitleRu : config.defaultTitle)}
        pageSubtitle={pageSubtitle ?? (isRu ? config.defaultSubtitleRu : config.defaultSubtitle)}
      >
        <div>
          <Outlet />
        </div>
      </SmartShell>
    </div>
  );
}

/**
 * Same shell, but for routes shared across multiple roles (e.g.
 * /shared/students/:id) where there's no single hardcoded `role` to pass —
 * it's derived from whoever is actually signed in (their current
 * activeRole, e.g. via the role switcher, falling back to primaryRole).
 */
export function SmartLayoutAuto() {
  const { activeRole, primaryRole } = useAuth();
  const role = (activeRole ?? primaryRole) as SmartRole | null;
  if (!role || !ROLE_CONFIG[role]) return null;
  return <SmartLayout role={role} />;
}
