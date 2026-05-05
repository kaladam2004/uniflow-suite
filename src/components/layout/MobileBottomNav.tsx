import { LayoutDashboard, BookMarked, CalendarDays, GraduationCap, User, BookOpen } from "lucide-react";
import { NavLink } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";

const STUDENT_ITEMS = [
  { to: "/student",          icon: LayoutDashboard, label: "Хона"    },
  { to: "/student/schedule", icon: CalendarDays,    label: "Ҷадвал"  },
  { to: "/student/homework", icon: BookOpen,        label: "Вазифа"  },
  { to: "/student/results",  icon: GraduationCap,   label: "Баҳоҳо"  },
  { to: "/student/profile",  icon: User,            label: "Профил"  },
];

export function MobileBottomNav() {
  const { primaryRole } = useAuth();
  if (primaryRole !== "student") return null;

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-50 nx-mobile-nav"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="grid grid-cols-5 h-16">
        {STUDENT_ITEMS.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.to === "/student"}
              className={({ isActive }) =>
                cn(
                  "h-full flex flex-col items-center justify-center gap-1 transition-all duration-200",
                  isActive ? "text-[hsl(var(--primary))]" : "text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]"
                )
              }
            >
              {({ isActive }) => (
                <>
                  <div className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-xl transition-all duration-300",
                    isActive
                      ? "bg-[hsl(var(--accent))]"
                      : "bg-transparent"
                  )}>
                    <item.icon
                      className="h-4.5 w-4.5"
                      style={{
                        width: 18,
                        height: 18,
                        strokeWidth: isActive ? 2.5 : 2,
                      }}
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
