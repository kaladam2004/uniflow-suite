import { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

interface PremiumEmptyStateProps {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function PremiumEmptyState({
  title,
  subtitle,
  icon,
  actionLabel,
  onAction,
  className,
}: PremiumEmptyStateProps) {
  return (
    <div className={cn("premium-empty animate-in zoom-in-95 duration-500", className)}>
      <div className="premium-empty-icon shadow-sm">
        {icon || <Plus className="h-8 w-8 text-muted-foreground/40" />}
      </div>
      <h3 className="premium-empty-title">{title}</h3>
      {subtitle && <p className="premium-empty-subtitle">{subtitle}</p>}
      {actionLabel && onAction && (
        <Button 
          variant="outline" 
          className="mt-6 rounded-xl border-primary/20 text-primary hover:bg-primary/5 px-6"
          onClick={onAction}
        >
          <Plus className="mr-2 h-4 w-4" />
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
