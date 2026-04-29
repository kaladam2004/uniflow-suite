import { Outlet } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { SmartShell, type SmartSidebarItem } from "@/components/smart";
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
import { AIAssistantWidget } from "@/components/ai/AIAssistantWidget";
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
} from "lucide-react";

const SUPER_ADMIN_NAV: SmartSidebarItem[] = [
  { to: "/super-admin", label: "Панели асосӣ", icon: LayoutDashboard, end: true, group: "Асосӣ" },

  { to: "/super-admin/users",       label: "Корбарон",        icon: Users,         group: "Идоракунӣ" },
  { to: "/super-admin/roles",       label: "Ролҳо",           icon: Network,       group: "Идоракунӣ" },
  { to: "/super-admin/faculties",   label: "Факултетҳо",      icon: Building2,     group: "Идоракунӣ" },
  { to: "/super-admin/departments", label: "Кафедраҳо",       icon: GraduationCap, group: "Идоракунӣ" },
  { to: "/super-admin/groups",      label: "Гурӯҳҳо",         icon: Users2,        group: "Идоракунӣ" },
  { to: "/super-admin/classrooms",  label: "Аудиторияҳо",     icon: Presentation,  group: "Идоракунӣ" },

  { to: "/super-admin/subjects",    label: "Фанҳо",           icon: BookOpen,      group: "Таълим" },
  { to: "/super-admin/curriculum",  label: "Нақшаи таълим",   icon: ClipboardList, group: "Таълим" },
  { to: "/super-admin/syllabus",    label: "Силлабусҳо",      icon: FileText,      group: "Таълим" },
  { to: "/super-admin/schedule",    label: "Ҷадвал",          icon: CalendarDays,  group: "Таълим" },
  { to: "/super-admin/journal",     label: "Журнал",          icon: ScrollText,    group: "Таълим" },
  { to: "/super-admin/ratings",     label: "Рейтингҳо",       icon: Star,          group: "Таълим" },
  { to: "/super-admin/exams",       label: "Имтиҳонҳо",       icon: GanttChartSquare, group: "Таълим" },
  { to: "/super-admin/results",     label: "Натиҷаҳо",        icon: Award,         group: "Таълим" },

  { to: "/super-admin/contracts",   label: "Шартномаҳо",      icon: Receipt,       group: "Модулҳо" },
  { to: "/super-admin/library",     label: "Китобхона",       icon: BookMarked,    group: "Модулҳо" },
  { to: "/super-admin/dormitory",   label: "Хобгоҳ",          icon: HomeIcon,      group: "Модулҳо" },
  { to: "/super-admin/announcements", label: "Эълонҳо",       icon: Megaphone,     group: "Модулҳо" },

  { to: "/super-admin/audit-logs",   label: "Audit Logs",     icon: History,       group: "Система" },
  { to: "/super-admin/calendar",     label: "Тақвими таълим", icon: CalendarDays,  group: "Система" },
  { to: "/super-admin/approvals",    label: "Тасдиқҳо",       icon: ClipboardList, group: "Система" },
  { to: "/super-admin/import-export", label: "Содирот/Воридот", icon: Download,    group: "Система" },
  { to: "/super-admin/ai-settings",  label: "Танзими AI",     icon: Sparkles,      group: "Система" },
  { to: "/super-admin/settings",     label: "Танзимоти система", icon: SettingsIcon, group: "Система" },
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
  { brand: string; roleLabel: string; items: SmartSidebarItem[]; defaultTitle: string; defaultSubtitle: string }
> = {
  rector: {
    brand: "SMART UMS · Ректорат",
    roleLabel: "Ректори донишгоҳ",
    items: RECTOR_NAV,
    defaultTitle: "Ректорат",
    defaultSubtitle: "Идоракунии стратегии донишгоҳ",
  },
  super_admin: {
    brand: "SMART UMS",
    roleLabel: "Супер Администратор",
    items: SUPER_ADMIN_NAV,
    defaultTitle: "Супер Администратор",
    defaultSubtitle: "Идоракунии умумии система",
  },
  dean: {
    brand: "SMART UMS · Деканат",
    roleLabel: "Декани факултет",
    items: DEAN_NAV,
    defaultTitle: "Деканат",
    defaultSubtitle: "Идоракунии факултет",
  },
  vice_dean: {
    brand: "SMART UMS · Муовини декан",
    roleLabel: "Муовини декан",
    items: VICE_DEAN_NAV,
    defaultTitle: "Муовини декан",
    defaultSubtitle: "Назорат ва тасдиқҳои факултет",
  },
  head_of_department: {
    brand: "SMART UMS · Кафедра",
    roleLabel: "Мудири кафедра",
    items: HOD_NAV,
    defaultTitle: "Кафедра",
    defaultSubtitle: "Идоракунии кадрҳо ва силлабусҳо",
  },
  teacher: {
    brand: "SMART UMS · Омӯзгор",
    roleLabel: "Омӯзгор",
    items: TEACHER_NAV,
    defaultTitle: "Кабинети омӯзгор",
    defaultSubtitle: "Дарсҳо, журнал ва натиҷаҳо",
  },
  curator: {
    brand: "SMART UMS · Куратор",
    roleLabel: "Куратори гурӯҳ",
    items: CURATOR_NAV,
    defaultTitle: "Панели куратор",
    defaultSubtitle: "Назорати гурӯҳ ва донишҷӯён",
  },
  student: {
    brand: "SMART UMS · Донишҷӯ",
    roleLabel: "Донишҷӯ",
    items: STUDENT_NAV,
    defaultTitle: "Кабинети донишҷӯ",
    defaultSubtitle: "Дарсҳо, баҳоҳо ва шартнома",
  },
  parent: {
    brand: "SMART UMS · Волидайн",
    roleLabel: "Волидайн",
    items: PARENT_NAV,
    defaultTitle: "Кабинети волидайн",
    defaultSubtitle: "Назорати таҳсили фарзанд",
  },
  registrar: {
    brand: "SMART UMS · Дафтари сабт",
    roleLabel: "Корманди дафтари сабт",
    items: REGISTRAR_NAV,
    defaultTitle: "Дафтари сабт",
    defaultSubtitle: "Идораи донишҷӯён ва фармонҳо",
  },
  librarian: {
    brand: "SMART UMS · Китобхона",
    roleLabel: "Китобдор",
    items: LIBRARIAN_NAV,
    defaultTitle: "Китобхона",
    defaultSubtitle: "Идораи китобхона ва қарзҳо",
  },
  dormitory_manager: {
    brand: "SMART UMS · Хобгоҳ",
    roleLabel: "Мудири хобгоҳ",
    items: DORMITORY_NAV,
    defaultTitle: "Хобгоҳ",
    defaultSubtitle: "Идораи хобгоҳ ва сокинон",
  },
  exam_manager: {
    brand: "SMART UMS · Имтиҳонот",
    roleLabel: "Мудири имтиҳонот",
    items: EXAM_MANAGER_NAV,
    defaultTitle: "Идораи имтиҳонот",
    defaultSubtitle: "Сесияҳо, ҷадвал, натиҷаҳо",
  },
  test_center_admin: {
    brand: "SMART UMS · Маркази тестҳо",
    roleLabel: "Маъмури маркази тестҳо",
    items: TEST_CENTER_NAV,
    defaultTitle: "Маркази тестҳо",
    defaultSubtitle: "AI Quiz ва базаи тестҳо",
  },
  academic_council: {
    brand: "SMART UMS · Шӯрои илмӣ",
    roleLabel: "Шӯрои илмӣ",
    items: ACADEMIC_COUNCIL_NAV,
    defaultTitle: "Шӯрои илмӣ",
    defaultSubtitle: "Назорати таълим ва силлабусҳо",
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

  return (
    <div data-role-theme={role} className="min-h-screen bg-background">
      <SmartShell
        brand={config.brand}
        user={{ name: userName, role: config.roleLabel, avatarUrl: profile?.avatar_url }}
        items={config.items}
        pageTitle={pageTitle ?? config.defaultTitle}
        pageSubtitle={pageSubtitle ?? config.defaultSubtitle}
      >
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
          <Outlet />
        </div>
        <AIAssistantWidget />
      </SmartShell>
    </div>
  );
}
