import { useMemo } from "react";
import {
  LayoutDashboard,
  Users,
  Shield,
  Building2,
  DoorOpen,
  GitBranch,
  UsersRound,
  ClipboardList,
  Settings,
  CalendarDays,
  BookOpen,
  GraduationCap,
  FileSpreadsheet,
  TrendingUp,
  FileCheck,
  Library,
  Home as HomeIcon,
  Bell,
  BookMarked,
  ScrollText,
  UserCircle,
  Megaphone,
  BookCopy,
  Users2,
  Microscope,
  Briefcase,
  MessageSquare,
  BarChart3,
  type LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { NavLink } from "@/components/NavLink";
import { useAuth, AppRole } from "@/contexts/AuthContext";
import { AppLogo } from "./AppLogo";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface NavItem {
  title: string;
  url: string;
  icon: LucideIcon;
  roles: AppRole[];
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

export function AppSidebar() {
  const { state } = useSidebar();
  const { t } = useTranslation();
  const { hasAnyRole, profile, primaryRole } = useAuth();
  const location = useLocation();
  const collapsed = state === "collapsed";

  const fullName = [profile?.last_name, profile?.first_name].filter(Boolean).join(" ") || profile?.email || "—";
  const initials = (profile?.first_name?.[0] ?? "") + (profile?.last_name?.[0] ?? "") || "U";

  const roleLabel: Record<string, string> = {
    teacher: "Омӯзгор",
    head_of_department: "Сардафтар",
    dean: "Декан",
    vice_dean: "Мудири декан",
    super_admin: "Администратор",
    student: "Донишҷӯ",
    parent: "Волидайн",
    registrar: "Регистратор",
    curator: "Куратор",
    rector: "Ректор",
    librarian: "Китобдор",
    academic_council: "Шӯрои академӣ",
    exam_manager: "Мудири имтиҳон",
    dormitory_manager: "Мудири хобгоҳ",
    test_center_admin: "Мудири тест-маркас",
  };

  const groups: NavGroup[] = useMemo(
    () => [
      {
        label: t("dashboard.overview"),
        items: [
          {
            title: "Панели асосӣ",
            url: "/dashboard",
            icon: LayoutDashboard,
            roles: [],
          },
          {
            title: "Курсҳои ман",
            url: "/my-courses",
            icon: BookMarked,
            roles: ["student"],
          },
          {
            title: t("nav.teacherProfile"),
            url: "/teacher-profile",
            icon: UserCircle,
            roles: ["teacher", "head_of_department", "dean", "vice_dean", "curator"],
          },
          {
            title: "Корти донишҷӯ",
            url: "/student-profile",
            icon: GraduationCap,
            roles: ["student"],
          },
          {
            title: t("nav.announcements"),
            url: "/announcements",
            icon: Megaphone,
            roles: ["super_admin", "rector", "dean", "vice_dean", "head_of_department", "registrar", "curator", "teacher"],
          },
          {
            title: "Эъломия ва огоҳиномаҳо",
            url: "/notifications",
            icon: Bell,
            roles: [],
          },
          {
            title: t("nav.curatorDashboard"),
            url: "/curator-dashboard",
            icon: Users2,
            roles: ["curator"],
          },
          {
            title: t("nav.headOfDepartment"),
            url: "/head-of-department",
            icon: Briefcase,
            roles: ["head_of_department"],
          },
          {
            title: t("nav.parentPortal"),
            url: "/parent-portal",
            icon: Users,
            roles: ["parent"],
          },
        ],
      },
      {
        label: t("nav.system"),
        items: [
          {
            title: t("nav.users"),
            url: "/admin/users",
            icon: Users,
            roles: ["super_admin"],
          },
          {
            title: t("nav.roles"),
            url: "/admin/roles",
            icon: Shield,
            roles: ["super_admin"],
          },
          {
            title: t("nav.faculties"),
            url: "/admin/faculties",
            icon: Building2,
            roles: ["super_admin", "rector"],
          },
          {
            title: t("nav.departments"),
            url: "/admin/departments",
            icon: GitBranch,
            roles: ["super_admin", "rector", "dean", "vice_dean", "head_of_department"],
          },
          {
            title: t("nav.groups"),
            url: "/admin/groups",
            icon: UsersRound,
            roles: ["super_admin", "rector", "dean", "vice_dean"],
          },
          {
            title: t("nav.classrooms"),
            url: "/admin/classrooms",
            icon: DoorOpen,
            roles: ["super_admin", "rector", "dean", "vice_dean"],
          },
          {
            title: t("nav.academicYears"),
            url: "/admin/calendar",
            icon: CalendarDays,
            roles: ["super_admin", "rector"],
          },
          {
            title: t("nav.subjects"),
            url: "/admin/subjects",
            icon: BookMarked,
            roles: ["super_admin", "rector", "academic_council", "dean", "head_of_department"],
          },
          {
            title: t("nav.curriculum"),
            url: "/admin/curriculum",
            icon: ScrollText,
            roles: ["super_admin", "rector", "academic_council", "dean", "vice_dean"],
          },
          {
            title: t("nav.students"),
            url: "/students",
            icon: GraduationCap,
            roles: ["super_admin", "rector", "registrar", "dean", "vice_dean", "head_of_department", "curator", "teacher"],
          },
          {
            title: t("nav.auditLogs"),
            url: "/admin/audit-logs",
            icon: ClipboardList,
            roles: ["super_admin"],
          },
          {
            title: t("common.settings"),
            url: "/admin/settings",
            icon: Settings,
            roles: ["super_admin"],
          },
        ],
      },
      {
        label: t("nav.schedule"),
        items: [
          {
            title: "Чадвали ман",
            url: "/schedule",
            icon: CalendarDays,
            roles: ["super_admin", "dean", "vice_dean", "head_of_department", "teacher", "student", "curator"],
          },
          {
            title: "Электронӣ журнал",
            url: "/journal",
            icon: BookOpen,
            roles: ["super_admin", "teacher", "head_of_department", "dean", "vice_dean", "curator", "student"],
          },
          {
            title: "Силлабус",
            url: "/syllabus",
            icon: BookCopy,
            roles: ["super_admin", "teacher", "head_of_department", "dean", "vice_dean", "academic_council"],
          },
          {
            title: "Рейтингҳо",
            url: "/ratings",
            icon: TrendingUp,
            roles: ["super_admin", "teacher", "vice_dean", "dean", "parent", "curator"],
          },
          {
            title: "Рейтингҳо",
            url: "/student-ratings",
            icon: TrendingUp,
            roles: ["student"],
          },
          {
            title: "Санҷишҳо ва тестҳо",
            url: "/exams",
            icon: GraduationCap,
            roles: ["super_admin", "exam_manager", "vice_dean", "dean", "teacher", "parent"],
          },
          {
            title: "Санҷишҳо ва тестҳо",
            url: "/student-exams",
            icon: GraduationCap,
            roles: ["student"],
          },
          {
            title: "Натиҷаҳо",
            url: "/results",
            icon: FileSpreadsheet,
            roles: ["super_admin", "parent", "dean", "vice_dean", "curator", "teacher"],
          },
          {
            title: "Натиҷаҳо",
            url: "/student-results",
            icon: FileSpreadsheet,
            roles: ["student"],
          },
          {
            title: t("nav.transcript"),
            url: "/transcript",
            icon: ScrollText,
            roles: ["super_admin", "student", "registrar", "dean", "vice_dean", "rector"],
          },
          {
            title: "Вазифаҳои хонагӣ",
            url: "/homework",
            icon: BookOpen,
            roles: ["super_admin", "teacher", "head_of_department", "student"],
          },
          {
            title: "AI Тестҳо",
            url: "/teacher/quizzes",
            icon: GraduationCap,
            roles: ["teacher", "test_center_admin", "exam_manager", "super_admin"],
          },
          {
            title: "AI Тестҳо",
            url: "/student/quizzes",
            icon: GraduationCap,
            roles: ["student"],
          },
          {
            title: t("nav.ratingPeriods"),
            url: "/rating-periods",
            icon: TrendingUp,
            roles: ["super_admin", "dean", "vice_dean", "rector", "academic_council"],
          },
        ],
      },
      {
        label: t("nav.contracts"),
        items: [
          {
            title: t("nav.contracts"),
            url: "/contracts",
            icon: FileCheck,
            roles: ["super_admin", "vice_dean", "dean", "rector", "registrar", "student", "parent"],
          },
          {
            title: "Китобхона",
            url: "/library",
            icon: Library,
            roles: ["super_admin", "librarian", "teacher", "student"],
          },
          {
            title: t("nav.dormitory"),
            url: "/dormitory",
            icon: HomeIcon,
            roles: ["super_admin", "dormitory_manager", "student", "curator"],
          },
          {
            title: t("nav.testCenter"),
            url: "/test-center",
            icon: Microscope,
            roles: ["super_admin", "test_center_admin"],
          },
          {
            title: t("nav.registrar"),
            url: "/registrar",
            icon: ClipboardList,
            roles: ["super_admin", "registrar"],
          },
        ],
      },
    ],
    [t],
  );

  const filteredGroups = groups
    .map((g) => ({
      ...g,
      items: g.items.filter((it) => it.roles.length === 0 || hasAnyRole(it.roles)),
    }))
    .filter((g) => g.items.length > 0);

  return (
    <Sidebar collapsible="icon" className="border-r-0">
      <SidebarHeader className="border-b border-sidebar-border h-16 flex items-center justify-center px-3">
        <AppLogo collapsed={collapsed} />
      </SidebarHeader>

      {/* User profile in sidebar */}
      {!collapsed && profile && (
        <div className="px-4 py-3 border-b border-sidebar-border">
          <div className="flex items-center gap-3">
            <Avatar className="h-9 w-9 flex-shrink-0">
              <AvatarImage src={profile.avatar_url ?? undefined} />
              <AvatarFallback className="bg-white/20 text-white text-sm font-bold">
                {initials.toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate leading-tight">{fullName}</p>
              <p className="text-[11px] text-white/60 mt-0.5">
                {primaryRole ? (roleLabel[primaryRole] ?? primaryRole) : "—"}
              </p>
            </div>
          </div>
        </div>
      )}

      <SidebarContent className="px-1.5 py-2">
        {filteredGroups.map((group) => (
          <SidebarGroup key={group.label}>
            {!collapsed && (
              <SidebarGroupLabel className="text-[10px] uppercase tracking-wider font-semibold px-2 py-1" style={{ color: "hsl(239 84% 67% / 0.45)" }}>
                {group.label}
              </SidebarGroupLabel>
            )}
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const isActive = location.pathname === item.url;
                  return (
                    <SidebarMenuItem key={item.url}>
                      <SidebarMenuButton
                        asChild
                        isActive={isActive}
                        tooltip={collapsed ? item.title : undefined}
                        className="rounded-lg transition-all duration-150"
                        style={isActive ? {
                          background: "hsl(239 84% 67% / 0.14)",
                          color: "hsl(239 84% 78%)",
                          borderLeft: "3px solid hsl(239 84% 67%)",
                          paddingLeft: collapsed ? undefined : "calc(0.5rem - 3px)",
                          boxShadow: "inset 0 0 0 1px hsl(239 84% 67% / 0.12)",
                        } : {
                          color: "hsl(215 28% 55%)",
                        }}
                      >
                        <NavLink to={item.url}>
                          <item.icon
                            className="h-4 w-4 shrink-0"
                            style={isActive ? {
                              filter: "drop-shadow(0 0 5px hsl(239 84% 67% / 0.65))",
                            } : undefined}
                          />
                          {!collapsed && <span className="text-[13px] font-medium">{item.title}</span>}
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-3">
        {!collapsed ? (
          <NavLink to="/teacher-profile" className="flex items-center gap-2 text-white/60 hover:text-white text-sm transition-colors">
            <Settings className="h-4 w-4" />
            <span>Танзимотҳо</span>
          </NavLink>
        ) : (
          <NavLink to="/teacher-profile">
            <Settings className="h-4 w-4 text-white/60 hover:text-white" />
          </NavLink>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
