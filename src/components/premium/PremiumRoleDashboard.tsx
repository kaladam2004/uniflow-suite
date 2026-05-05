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
      {/* Stats Grid - Enhanced */}
      {stats.length > 0 && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 mb-10">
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

      {/* Bento Grid Sections */}
      <div className={cn(
        "grid gap-8",
        activity.length > 0 ? "lg:grid-cols-3" : "grid-cols-1",
      )}>
        <div className={cn(
          "space-y-8",
          activity.length > 0 ? "lg:col-span-2" : "",
        )}>
          {sections.length === 0 && !loading && (
            <PremiumEmpty
              title="Маълумот нест"
              subtitle="Ҳоло барои нишон додан чизе нест. Ба зудӣ маълумот пайдо мешавад."
            />
          )}
          
          <div className="ng-bento-grid">
            {sections.map((sec) => (
              <div
                key={sec.id}
                className={cn(
                  "ng-card flex flex-col h-full",
                  sec.span === 2 && "md:col-span-2",
                  sec.span === 3 && "md:col-span-3 lg:col-span-4",
                )}
              >
                <div className="flex items-center justify-between gap-4 px-8 pt-7 pb-4">
                  <div className="flex items-center gap-4 min-w-0">
                    {sec.icon && (
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[hsl(var(--ng-indigo)/0.1)] text-[hsl(var(--ng-indigo))] shrink-0 shadow-inner">
                        {sec.icon}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="text-sm font-black tracking-tight text-foreground uppercase tracking-[0.1em]">
                        {sec.title}
                      </h3>
                      {sec.description && (
                        <p className="text-[11px] font-medium text-muted-foreground mt-1 opacity-70">
                          {sec.description}
                        </p>
                      )}
                    </div>
                  </div>
                  {sec.href && (
                    <Button asChild variant="ghost" size="sm" className="h-9 rounded-xl hover:bg-[hsl(var(--ng-indigo)/0.05)] hover:text-[hsl(var(--ng-indigo))] text-[11px] font-bold uppercase tracking-wider group">
                      <Link to={sec.href}>
                        {sec.hrefLabel ?? "Бештар"}
                        <ArrowRight className="h-3.5 w-3.5 ml-2 transition-transform group-hover:translate-x-1" />
                      </Link>
                    </Button>
                  )}
                </div>
                <div className="px-8 pb-8 pt-2 flex-1">{sec.children}</div>
              </div>
            ))}
          </div>
        </div>

        {activity.length > 0 && (
          <div className="ng-card h-fit">
            <div className="flex items-center gap-4 px-8 pt-7 pb-4 border-b border-border/40">
              <div className="h-10 w-10 rounded-2xl bg-[hsl(var(--ng-indigo)/0.1)] text-[hsl(var(--ng-indigo))] flex items-center justify-center">
                <Clock className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-black tracking-tight text-foreground uppercase tracking-[0.1em]">
                Фаъолияти охирин
              </h3>
            </div>
            <div className="p-4 space-y-1">
              {activity.slice(0, 8).map((a) => {
                const tone = a.type ?? "info";
                const Icon =
                  tone === "success" ? CheckCircle2 :
                  tone === "warning" ? AlertCircle :
                  tone === "error" ? AlertCircle : Sparkles;
                const toneCls =
                  tone === "success" ? "bg-emerald-500/10 text-emerald-500" :
                  tone === "warning" ? "bg-amber-500/10 text-amber-500" :
                  tone === "error" ? "bg-[hsl(var(--ng-rose)/0.1)] text-[hsl(var(--ng-rose))]" :
                  "bg-[hsl(var(--ng-cyan)/0.1)] text-[hsl(var(--ng-cyan))]";
                return (
                  <div
                    key={a.id}
                    className="flex items-start gap-4 p-4 rounded-2xl hover:bg-muted/50 transition-all duration-300 group"
                  >
                    <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform duration-300 group-hover:scale-110", toneCls)}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-foreground truncate group-hover:text-[hsl(var(--ng-indigo))] transition-colors">{a.title}</p>
                      {a.description && (
                        <p className="text-[11px] font-medium text-muted-foreground line-clamp-2 mt-1 opacity-70 group-hover:opacity-100 transition-opacity">{a.description}</p>
                      )}
                      <p className="text-[9px] text-muted-foreground/50 mt-2 uppercase tracking-[0.1em] font-black group-hover:text-[hsl(var(--ng-indigo)/0.6)] transition-colors">
                        {a.timestamp}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </PremiumPage>
  );
}
