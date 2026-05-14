import {
  LayoutDashboard, BookMarked, CalendarDays, GraduationCap,
  User, BookOpen, Users, ClipboardCheck, ScrollText, TrendingUp,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";

type NavItem = { to: string; icon: React.ComponentType<{ style?: React.CSSProperties; className?: string }>; label: string; end?: boolean };

const STUDENT_ITEMS: NavItem[] = [
  { to: "/student",          icon: LayoutDashboard, label: "Хона",    end: true },
  { to: "/student/schedule", icon: CalendarDays,    label: "Ҷадвал"        },
  { to: "/student/homework", icon: BookOpen,        label: "Вазифа"        },
  { to: "/student/results",  icon: GraduationCap,   label: "Баҳоҳо"        },
  { to: "/student/profile",  icon: User,            label: "Профил"        },
];

const TEACHER_ITEMS: NavItem[] = [
  { to: "/teacher",           icon: LayoutDashboard, label: "Хона",    end: true },
  { to: "/teacher/schedule",  icon: CalendarDays,    label: "Ҷадвал"        },
  { to: "/teacher/journal",   icon: ScrollText,      label: "Журнал"        },
  { to: "/teacher/homework",  icon: BookOpen,        label: "Вазифа"        },
  { to: "/teacher/profile",   icon: User,            label: "Профил"        },
];

const PARENT_ITEMS: NavItem[] = [
  { to: "/parent",              icon: LayoutDashboard, label: "Хона",    end: true },
  { to: "/parent/children",     icon: Users,           label: "Фарзанд"       },
  { to: "/parent/performance",  icon: TrendingUp,      label: "Натиҷа"        },
  { to: "/parent/schedule",     icon: CalendarDays,    label: "Ҷадвал"        },
  { to: "/parent/profile",      icon: User,            label: "Профил"        },
];

const CURATOR_ITEMS: NavItem[] = [
  { to: "/curator",             icon: LayoutDashboard, label: "Хона",    end: true },
  { to: "/curator/students",    icon: Users,           label: "Гурӯҳ"         },
  { to: "/curator/attendance",  icon: ClipboardCheck,  label: "Иштирок"       },
  { to: "/curator/schedule",    icon: CalendarDays,    label: "Ҷадвал"        },
  { to: "/curator/profile",     icon: User,            label: "Профил"        },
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
  if (!items) return null;

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-50 nx-mobile-nav"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="grid h-16" style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
        {items.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "h-full flex flex-col items-center justify-center gap-1 transition-all duration-200",
                  isActive
                    ? "text-[hsl(var(--primary))]"
                    : "text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]"
                )
              }
            >
              {({ isActive }) => (
                <>
                  <div
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-xl transition-all duration-300",
                      isActive ? "bg-[hsl(var(--accent))]" : "bg-transparent"
                    )}
                  >
                    <item.icon
                      style={{ width: 18, height: 18, strokeWidth: isActive ? 2.5 : 2 }}
                    />
                  </div>
                  <span className="text-[9px] font-black uppercase tracking-widest leading-none">
                    {item.label}
                  </span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
