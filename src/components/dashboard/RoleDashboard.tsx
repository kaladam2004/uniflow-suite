// Backwards-compatible RoleDashboard — now powered by PremiumRoleDashboard.
// All 15 role dashboards inherit the new Apple-style design automatically.
import { useTranslation } from "react-i18next";
import { useMemo } from "react";
import {
  PremiumRoleDashboard,
  type DashboardStat,
  type DashboardSection,
  type DashboardActivity,
} from "@/components/premium/PremiumRoleDashboard";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

interface RoleDashboardProps {
  title: string;
  stats: Array<{
    title: string;
    value: string | number;
    change?: string;
    icon: React.ElementType;
    color?: string;
  }>;
  quickActions: Array<{
    title: string;
    description: string;
    path: string;
    icon: React.ElementType;
    variant?: "default" | "secondary" | "outline";
  }>;
  recentActivity?: Array<{
    id: string;
    title: string;
    description: string;
    timestamp: string;
    type: "info" | "success" | "warning" | "error";
  }>;
}

// Map legacy color string -> premium tone
function mapTone(color?: string): DashboardStat["tone"] {
  if (!color) return "primary";
  if (color.includes("emerald") || color.includes("green")) return "success";
  if (color.includes("amber") || color.includes("yellow") || color.includes("orange")) return "warning";
  if (color.includes("blue") || color.includes("sky") || color.includes("cyan")) return "info";
  if (color.includes("violet") || color.includes("purple") || color.includes("indigo")) return "violet";
  if (color.includes("rose") || color.includes("pink") || color.includes("red")) return "rose";
  return "primary";
}

export function RoleDashboard({ title, stats, quickActions, recentActivity }: RoleDashboardProps) {
  const { t } = useTranslation();

  const premiumStats = useMemo<DashboardStat[]>(
    () =>
      stats.map((s) => {
        const Icon = s.icon;
        return {
          icon: <Icon className="h-5 w-5" />,
          label: s.title,
          value: s.value,
          tone: mapTone(s.color),
          delta: s.change ? { value: s.change, trend: "up" as const } : undefined,
        };
      }),
    [stats]
  );

  const sections = useMemo<DashboardSection[]>(() => {
    if (!quickActions.length) return [];
    return [
      {
        id: "quick-actions",
        title: t("dashboard.quickActions"),
        description: "Амалҳои зуд барои корҳои ҳаррӯза",
        span: 2,
        children: (
          <div className="grid gap-3 sm:grid-cols-2">
            {quickActions.map((action, i) => {
              const Icon = action.icon;
              return (
                <Button
                  key={i}
                  asChild
                  variant="outline"
                  className="h-auto justify-start gap-3 p-4 rounded-xl border-border/60 hover:border-primary/40 hover:bg-primary/5 transition-all group"
                >
                  <Link to={action.path}>
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors flex-shrink-0">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="flex flex-col items-start min-w-0 flex-1">
                      <span className="text-sm font-semibold text-foreground truncate w-full">
                        {action.title}
                      </span>
                      <span className="text-xs text-muted-foreground line-clamp-2 text-left font-normal">
                        {action.description}
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors flex-shrink-0" />
                  </Link>
                </Button>
              );
            })}
          </div>
        ),
      },
    ];
  }, [quickActions, t]);

  const activity = useMemo<DashboardActivity[]>(
    () =>
      (recentActivity ?? []).map((a) => ({
        id: a.id,
        title: a.title,
        description: a.description,
        timestamp: a.timestamp,
        type: a.type,
      })),
    [recentActivity]
  );

  return (
    <PremiumRoleDashboard
      eyebrow="Smart UMS"
      title={title}
      subtitle="Системаи идоракунии донишгоҳ — панели шумо"
      stats={premiumStats}
      sections={sections}
      activity={activity}
    />
  );
}
