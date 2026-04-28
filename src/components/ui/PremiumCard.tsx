import React from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

interface PremiumCardProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  description?: string;
  icon?: React.ElementType;
  iconColor?: string;
  glass?: boolean;
  gradient?: boolean;
  actions?: React.ReactNode;
}

export function PremiumCard({
  title,
  description,
  icon: Icon,
  iconColor,
  glass = false,
  gradient = false,
  actions,
  children,
  className,
  ...props
}: PremiumCardProps) {
  return (
    <Card
      className={cn(
        "eight-block-item overflow-hidden transition-all duration-300",
        glass && "premium-glass",
        gradient && "premium-gradient-card",
        "border-border/50 shadow-sm hover:shadow-lg",
        className
      )}
      {...props}
    >
      {(title || Icon || actions) && (
        <CardHeader className="pb-3 flex flex-row items-center justify-between space-y-0">
          <div className="flex items-center gap-3">
            {Icon && (
              <div className={cn("p-2 rounded-lg bg-background/50", iconColor || "text-primary")}>
                <Icon className="h-5 w-5" />
              </div>
            )}
            <div className="space-y-1">
              {title && <CardTitle className="text-base font-bold tracking-tight">{title}</CardTitle>}
              {description && <CardDescription className="text-xs">{description}</CardDescription>}
            </div>
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </CardHeader>
      )}
      <CardContent className={cn(title ? "pt-0" : "pt-6")}>{children}</CardContent>
    </Card>
  );
}
