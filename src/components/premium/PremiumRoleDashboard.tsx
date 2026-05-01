// PremiumRoleDashboard — single Apple-style dashboard layout used by every role.
// Premium banner + stats grid + sections + recent activity.
import { ReactNode } from "react";
import { PremiumPage } from "./PremiumPage";
import { PremiumStat } from "./PremiumStat";
import { PremiumCard } from "./PremiumCard";
import { PremiumEmpty } from "./PremiumStates";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { ArrowRight, Sparkles, Clock, AlertCircle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface DashboardStat {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  tone?: "primary" | "success" | "warning" | "info" | "violet" | "rose";
  delta?: { value: string; trend: "up" | "down" | "flat" };
}

export interface DashboardSection {
  id: string;
  title: string;
  description?: string;
  icon?: ReactNode;
  href?: string;
  hrefLabel?: string;
  children: ReactNode;
  span?: 1 | 2 | 3;
}

export interface DashboardActivity {
  id: string;
  title: string;
  description?: string;
  timestamp: string;
  type?: "info" | "success" | "warning" | "error";
}

interface PremiumRoleDashboardProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  greeting?: string; // e.g. "Хуш омадед, Алӣ"
  actions?: ReactNode;
  stats?: DashboardStat[];
  sections?: DashboardSection[];
  activity?: DashboardActivity[];
  loading?: boolean;
}

export function PremiumRoleDashboard({
  eyebrow = "Smart UMS",
  title,
  subtitle,
  greeting,
  actions,
  stats = [],
  sections = [],
  activity = [],
  loading,
}: PremiumRoleDashboardProps) {
  return (
    <PremiumPage
      eyebrow={eyebrow}
      title={greeting ?? title}
      subtitle={subtitle}
      actions={actions}
    >
      {/* Stats */}
      {stats.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
          {stats.map((s, i) => (
            <PremiumStat
              key={i}
              icon={s.icon}
              label={s.label}
              value={s.value}
              tone={s.tone}
              delta={s.delta}
            />
          ))}
        </div>
      )}

      {/* Sections + Activity */}
      <div className={cn(
        "grid gap-6",
        activity.length > 0 ? "lg:grid-cols-3" : "lg:grid-cols-1",
      )}>
        <div className={cn(
          "space-y-6",
          activity.length > 0 ? "lg:col-span-2" : "",
        )}>
          {sections.length === 0 && !loading && (
            <PremiumEmpty
              title="Маълумот нест"
              subtitle="Ҳоло барои нишон додан чизе нест. Ба зудӣ маълумот пайдо мешавад."
            />
          )}
          <div className="grid gap-6 md:grid-cols-2">
            {sections.map((sec) => (
              <PremiumCard
                key={sec.id}
                padding="none"
                className={cn(
                  sec.span === 2 && "md:col-span-2",
                  "overflow-hidden",
                )}
              >
                <div className="flex items-center justify-between gap-3 px-6 pt-5 pb-3 border-b border-border/60">
                  <div className="flex items-center gap-3 min-w-0">
                    {sec.icon && (
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary flex-shrink-0">
                        {sec.icon}
                      </span>
                    )}
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold tracking-tight text-foreground truncate">
                        {sec.title}
                      </h3>
                      {sec.description && (
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">
                          {sec.description}
                        </p>
                      )}
                    </div>
                  </div>
                  {sec.href && (
                    <Button asChild variant="ghost" size="sm" className="text-xs flex-shrink-0">
                      <Link to={sec.href}>
                        {sec.hrefLabel ?? "Бештар"}
                        <ArrowRight className="h-3 w-3 ml-1" />
                      </Link>
                    </Button>
                  )}
                </div>
                <div className="p-6">{sec.children}</div>
              </PremiumCard>
            ))}
          </div>
        </div>

        {activity.length > 0 && (
          <PremiumCard padding="none" className="overflow-hidden h-fit">
            <div className="flex items-center gap-2 px-6 pt-5 pb-3 border-b border-border/60">
              <Clock className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold tracking-tight text-foreground">
                Фаъолияти охирин
              </h3>
            </div>
            <div className="p-3">
              {activity.slice(0, 8).map((a) => {
                const tone = a.type ?? "info";
                const Icon =
                  tone === "success" ? CheckCircle2 :
                  tone === "warning" ? AlertCircle :
                  tone === "error" ? AlertCircle : Sparkles;
                const toneCls =
                  tone === "success" ? "bg-emerald-50 text-emerald-600" :
                  tone === "warning" ? "bg-amber-50 text-amber-600" :
                  tone === "error" ? "bg-rose-50 text-rose-600" :
                  "bg-sky-50 text-sky-600";
                return (
                  <div
                    key={a.id}
                    className="flex items-start gap-3 px-3 py-2.5 rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    <div className={cn("h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0", toneCls)}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground truncate">{a.title}</p>
                      {a.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{a.description}</p>
                      )}
                      <p className="text-[10px] text-muted-foreground/70 mt-1 uppercase tracking-wider font-semibold">
                        {a.timestamp}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </PremiumCard>
        )}
      </div>
    </PremiumPage>
  );
}
