import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface DashboardSection {
  id: string | number;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  action?: React.ReactNode;
}

export interface DashboardStat {
  icon: React.ReactNode;
  title: string;
  value: string | number;
  change?: string;
  color?: string;
}

interface DashboardShellProps {
  title: string;
  subtitle?: string;
  stats?: DashboardStat[];
  sections: DashboardSection[];
  action?: React.ReactNode;
}

export function DashboardShell({
  title,
  subtitle,
  stats,
  sections,
  action,
}: DashboardShellProps) {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          {subtitle && <p className="text-muted-foreground mt-1">{subtitle}</p>}
        </div>
        {action && <div>{action}</div>}
      </div>

      {/* Stats Grid */}
      {stats && stats.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((stat, idx) => (
            <Card key={idx} className="border-l-4 border-l-primary/50 hover:shadow-md transition-shadow">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      {stat.title}
                    </p>
                    <p className="text-2xl font-bold mt-2">{stat.value}</p>
                    {stat.change && (
                      <p className="text-xs text-muted-foreground mt-1">{stat.change}</p>
                    )}
                  </div>
                  <div className={`text-3xl opacity-20 ${stat.color || "text-muted"}`}>
                    {stat.icon}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Sections */}
      <div className="space-y-6">
        {sections.map((section, idx) => (
          <Card key={section.id} className="overflow-hidden">
            <CardHeader className="bg-muted/40 border-b pb-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary text-primary-foreground font-bold text-sm">
                    {section.id}
                  </div>
                  <div>
                    <CardTitle className="text-lg">{section.title}</CardTitle>
                    {section.description && (
                      <p className="text-sm text-muted-foreground mt-0.5">
                        {section.description}
                      </p>
                    )}
                  </div>
                </div>
                {section.action && <div>{section.action}</div>}
              </div>
            </CardHeader>
            <CardContent className="pt-6">{section.children}</CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
