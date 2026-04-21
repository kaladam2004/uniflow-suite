import { LayoutDashboard, BookMarked, CalendarDays, GraduationCap, User } from "lucide-react";
import { NavLink } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";

/**
 * Mobile bottom navigation — нишон дода мешавад танҳо барои донишҷӯ
 * ва танҳо дар экранҳои хурд (md:hidden).
 */
export function MobileBottomNav() {
  const { primaryRole } = useAuth();
  if (primaryRole !== "student") return null;

  const items = [
    { to: "/dashboard", icon: LayoutDashboard, label: "Хона" },
    { to: "/my-courses", icon: BookMarked, label: "Курсҳо" },
    { to: "/schedule", icon: CalendarDays, label: "Ҷадвал" },
    { to: "/student-exams", icon: GraduationCap, label: "Имтиҳон" },
    { to: "/student-profile", icon: User, label: "Профил" },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-background border-t border-border shadow-lg">
      <ul className="grid grid-cols-5 h-16">
        {items.map((it) => (
          <li key={it.to}>
            <NavLink
              to={it.to}
              className={({ isActive }) =>
                cn(
                  "flex flex-col items-center justify-center gap-0.5 h-full text-[10px] font-medium transition-colors",
                  isActive ? "text-primary" : "text-muted-foreground hover:text-foreground",
                )
              }
            >
              <it.icon className="h-5 w-5" />
              <span>{it.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
