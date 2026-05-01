// Premium empty / loading / error states.
import { ReactNode } from "react";
import { Inbox, Loader2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface PremiumEmptyProps {
  icon?: ReactNode;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}

export function PremiumEmpty({ icon, title, subtitle, action, className }: PremiumEmptyProps) {
  return (
    <div className={cn("premium-empty", className)}>
      <div className="premium-empty-icon">{icon ?? <Inbox className="h-7 w-7" />}</div>
      <div className="premium-empty-title">{title}</div>
      {subtitle && <div className="premium-empty-subtitle">{subtitle}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function PremiumLoading({ label = "Боргирӣ..." }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-12 text-slate-500">
      <Loader2 className="h-5 w-5 animate-spin text-primary" />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}

export function PremiumError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="premium-empty">
      <div className="premium-empty-icon bg-rose-50 text-rose-600">
        <AlertCircle className="h-7 w-7" />
      </div>
      <div className="premium-empty-title text-rose-700">Хато рух дод</div>
      <div className="premium-empty-subtitle">{message}</div>
      {onRetry && (
        <button onClick={onRetry} className="premium-btn-ghost mt-4">
          Кӯшиши такрорӣ
        </button>
      )}
    </div>
  );
}

export function PremiumSkeleton({ className }: { className?: string }) {
  return <div className={cn("premium-skeleton", className)} />;
}

export function PremiumStatSkeleton() {
  return (
    <div className="premium-stat">
      <PremiumSkeleton className="h-10 w-10 rounded-xl mb-3" />
      <PremiumSkeleton className="h-3 w-24 mb-3" />
      <PremiumSkeleton className="h-8 w-20" />
    </div>
  );
}
