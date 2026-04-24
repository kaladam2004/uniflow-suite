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
  const { hasAnyRole } = useAuth();
  const location = useLocation();
  const collapsed = state === "collapsed";

  const groups: NavGroup[] = useMemo(
    () => [
      {
        label: t("dashboard.overview"),
        items: [
          {
            title: t("nav.dashboard"),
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
            title: "Эъломияҳо ва Огоҳиномаҳо",
            url: "/notifications",
            icon: Bell,
            roles: [],
          },
          {
            title: t("nav.approvalInbox"),
            url: "/admin/approval-inbox",
            icon: GitBranch,
            roles: ["dean", "vice_dean", "super_admin"],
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
            title: t("nav.schedule"),
            url: "/schedule",
            icon: CalendarDays,
            roles: [
              "super_admin",
              "dean",
              "vice_dean",
              "head_of_department",
              "teacher",
              "student",
              "curator",
            ],
          },
          {
            title: t("nav.journal"),
            url: "/journal",
            icon: BookOpen,
            roles: ["super_admin", "teacher", "head_of_department", "dean", "vice_dean", "curator", "student"],
          },
          {
            title: t("nav.ratings"),
            url: "/ratings",
            icon: TrendingUp,
            roles: ["super_admin", "teacher", "vice_dean", "dean", "parent", "curator"],
          },
          {
            title: t("nav.ratings"),
            url: "/student-ratings",
            icon: TrendingUp,
            roles: ["student"],
          },
          {
            title: t("nav.exams"),
            url: "/exams",
            icon: GraduationCap,
            roles: ["super_admin", "exam_manager", "vice_dean", "dean", "teacher", "parent"],
          },
          {
            title: t("nav.exams"),
            url: "/student-exams",
            icon: GraduationCap,
            roles: ["student"],
          },
          {
            title: t("nav.results"),
            url: "/results",
            icon: FileSpreadsheet,
            roles: ["super_admin", "parent", "dean", "vice_dean", "curator", "teacher"],
          },
          {
            title: t("nav.results"),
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
            title: t("nav.syllabus"),
            url: "/syllabus",
            icon: BookCopy,
            roles: ["super_admin", "teacher", "head_of_department", "dean", "vice_dean", "academic_council"],
          },
          {
            title: t("nav.homework"),
            url: "/homework",
            icon: BookOpen,
            roles: ["super_admin", "teacher", "head_of_department", "student"],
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
            title: t("nav.library"),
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
    <Sidebar collapsible="icon" className="border-r-sidebar-border">
      <SidebarHeader className="border-b border-sidebar-border h-16 flex items-center justify-center px-3">
        <AppLogo collapsed={collapsed} />
      </SidebarHeader>

      <SidebarContent className="px-1.5 py-2">
        {filteredGroups.map((group) => (
          <SidebarGroup key={group.label}>
            {!collapsed && (
              <SidebarGroupLabel className="text-sidebar-foreground/60 text-[11px] uppercase tracking-wider font-semibold px-2">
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
                        className="data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground hover:bg-sidebar-accent text-sidebar-foreground"
                      >
                        <NavLink to={item.url}>
                          <item.icon className="h-4 w-4 shrink-0" />
                          {!collapsed && <span className="text-sm">{item.title}</span>}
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

      <SidebarFooter className="border-t border-sidebar-border p-2">
        <div className="ums-accent-strip rounded-full" />
      </SidebarFooter>
    </Sidebar>
  );
}
