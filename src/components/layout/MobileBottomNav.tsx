import {
  LayoutDashboard, BookMarked, CalendarDays, GraduationCap,
  User, BookOpen, Users, ClipboardCheck, ScrollText, TrendingUp,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import i18n from "@/i18n";

type NavItem = {
  to: string;
  icon: React.ComponentType<{ style?: React.CSSProperties; className?: string }>;
  label: string;
  labelRu: string;
  end?: boolean;
};

const STUDENT_ITEMS: NavItem[] = [
  { to: "/student",          icon: LayoutDashboard, label: "Хона",    labelRu: "Главная", end: true },
  { to: "/student/schedule", icon: CalendarDays,    label: "Ҷадвал",  labelRu: "Расписание" },
  { to: "/student/homework", icon: BookOpen,        label: "Вазифа",  labelRu: "Задания" },
  { to: "/student/results",  icon: GraduationCap,   label: "Баҳоҳо",  labelRu: "Оценки" },
  { to: "/student/profile",  icon: User,            label: "Профил",  labelRu: "Профиль" },
];

const TEACHER_ITEMS: NavItem[] = [
  { to: "/teacher",           icon: LayoutDashboard, label: "Хона",    labelRu: "Главная", end: true },
  { to: "/teacher/schedule",  icon: CalendarDays,    label: "Ҷадвал",  labelRu: "Расписание" },
  { to: "/teacher/journal",   icon: ScrollText,      label: "Журнал",  labelRu: "Журнал" },
  { to: "/teacher/homework",  icon: BookOpen,        label: "Вазифа",  labelRu: "Задания" },
  { to: "/teacher/profile",   icon: User,            label: "Профил",  labelRu: "Профиль" },
];

const PARENT_ITEMS: NavItem[] = [
  { to: "/parent",             icon: LayoutDashboard, label: "Хона",    labelRu: "Главная", end: true },
  { to: "/parent/children",    icon: Users,           label: "Фарзанд", labelRu: "Дети" },
  { to: "/parent/performance", icon: TrendingUp,      label: "Натиҷа",  labelRu: "Результаты" },
  { to: "/parent/schedule",    icon: CalendarDays,    label: "Ҷадвал",  labelRu: "Расписание" },
  { to: "/parent/profile",     icon: User,            label: "Профил",  labelRu: "Профиль" },
];

const CURATOR_ITEMS: NavItem[] = [
  { to: "/curator",            icon: LayoutDashboard, label: "Хона",    labelRu: "Главная", end: true },
  { to: "/curator/students",   icon: Users,           label: "Гурӯҳ",   labelRu: "Группа" },
  { to: "/curator/attendance", icon: ClipboardCheck,  label: "Иштирок", labelRu: "Посещаемость" },
  { to: "/curator/schedule",   icon: CalendarDays,    label: "Ҷадвал",  labelRu: "Расписание" },
  { to: "/curator/profile",    icon: User,            label: "Профил",  labelRu: "Профиль" },
];

const NAV_MAP: Record<string, NavItem[]> = {
  student: STUDENT_ITEMS,
  teacher: TEACHER_ITEMS,
  parent:  PARENT_ITEMS,
  curator: CURATOR_ITEMS,
};

export function MobileBottomNav() {
  const { primaryRole } = useAuth();
  const items = primaryRole ? NAV_MAP[primaryRole] : null;
  const isRu = i18n.language === "ru";
  if (!items) return null;

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-50"
      style={{
        paddingBottom: "env(safe-area-inset-bottom)",
        background: "hsl(var(--card) / 0.95)",
        backdropFilter: "blur(20px) saturate(150%)",
        WebkitBackdropFilter: "blur(20px) saturate(150%)",
        borderTop: "1px solid hsl(var(--border))",
        boxShadow: "0 -4px 24px hsl(220 30% 20% / 0.08)",
      }}
    >
      <ul
        className="grid h-16"
        style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}
      >
        {items.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "h-full flex flex-col items-center justify-center gap-1 transition-colors duration-200",
                  isActive
                    ? "text-[hsl(var(--primary))]"
                    : "text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]"
                )
              }
            >
              {({ isActive }) => (
                <>
                  {/* Icon in pill container */}
                  <div
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-xl transition-all duration-300",
                    )}
                    style={isActive ? {
                      background: "hsl(var(--primary) / 0.12)",
                    } : {}}
                  >
                    <item.icon
                      style={{
                        width: 18,
                        height: 18,
                        strokeWidth: isActive ? 2.5 : 1.75,
                      }}
                    />
                  </div>
                  {/* Active indicator dot */}
                  {isActive ? (
                    <div
                      className="h-1 w-1 rounded-full"
                      style={{ background: "hsl(var(--primary))" }}
                    />
                  ) : (
                    <span
                      className="text-[9px] font-bold uppercase tracking-wide leading-none"
                    >
                      {isRu ? item.labelRu : item.label}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
