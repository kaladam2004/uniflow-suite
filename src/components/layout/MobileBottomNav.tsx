import { LayoutDashboard, BookMarked, CalendarDays, GraduationCap, User } from "lucide-react";
import { NavLink } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

export function MobileBottomNav() {
  const { primaryRole } = useAuth();
  if (primaryRole !== "student") return null;

  const items = [
    { to: "/dashboard",      icon: LayoutDashboard, label: "Хона"    },
    { to: "/my-courses",     icon: BookMarked,       label: "Курсҳо"  },
    { to: "/schedule",       icon: CalendarDays,     label: "Ҷадвал"  },
    { to: "/student-exams",  icon: GraduationCap,    label: "Имтиҳон" },
    { to: "/student-profile",icon: User,             label: "Профил"  },
  ];

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-40 nx-mobile-nav"
      style={{ height: 64 }}
    >
      <ul className="grid grid-cols-5 h-full">
        {items.map((it) => (
          <li key={it.to}>
            <NavLink to={it.to}>
              {({ isActive }) => (
                <span
                  className={`nx-mobile-nav-item h-full flex flex-col items-center justify-center gap-1 ${isActive ? "active" : ""}`}
                >
                  <it.icon
                    style={{
                      width: 20,
                      height: 20,
                      filter: isActive
                        ? "drop-shadow(0 0 6px hsl(239 84% 67% / 0.7))"
                        : "none",
                      color: isActive
                        ? "hsl(239 84% 75%)"
                        : "hsl(220 18% 52%)",
                      transition: "all 150ms",
                    }}
                  />
                  <span
                    style={{
                      fontSize: 9,
                      fontWeight: 700,
                      letterSpacing: "0.06em",
                      textTransform: "uppercase",
                      color: isActive ? "hsl(239 84% 75%)" : "hsl(220 18% 52%)",
                    }}
                  >
                    {it.label}
                  </span>
                </span>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
