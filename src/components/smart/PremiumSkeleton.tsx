import { cn } from "@/lib/utils";

interface PremiumSkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "text" | "rect" | "circle";
}

export function PremiumSkeleton({
  variant = "rect",
  className,
  ...props
}: PremiumSkeletonProps) {
  return (
    <div
      className={cn(
        "premium-skeleton",
        variant === "circle" && "rounded-full",
        className
      )}
      {...props}
    />
  );
}

export function PremiumTableSkeleton({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="w-full space-y-4 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <PremiumSkeleton className="h-10 w-[250px]" />
        <div className="flex gap-2">
          <PremiumSkeleton className="h-10 w-20" />
          <PremiumSkeleton className="h-10 w-20" />
        </div>
      </div>
      <div className="border border-border rounded-xl overflow-hidden">
        <div className="bg-muted/30 h-12 flex items-center px-4 gap-4">
          {Array.from({ length: cols }).map((_, i) => (
            <PremiumSkeleton key={i} className="h-4 flex-1" />
          ))}
        </div>
        <div className="p-4 space-y-6">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="flex items-center gap-4">
              {Array.from({ length: cols }).map((_, j) => (
                <PremiumSkeleton key={j} className="h-4 flex-1" />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PremiumDashboardSkeleton() {
  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="bg-card border border-border p-6 rounded-2xl space-y-3">
            <PremiumSkeleton className="h-4 w-24" />
            <PremiumSkeleton className="h-8 w-16" />
            <PremiumSkeleton className="h-3 w-32" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-card border border-border rounded-2xl h-[400px]">
          <div className="p-6 border-b border-border flex justify-between">
            <PremiumSkeleton className="h-6 w-48" />
            <PremiumSkeleton className="h-6 w-24" />
          </div>
          <div className="p-8 flex items-end justify-between h-[280px] gap-2">
            {Array.from({ length: 12 }).map((_, i) => (
              <PremiumSkeleton key={i} className="flex-1" style={{ height: `${Math.random() * 80 + 20}%` }} />
            ))}
          </div>
        </div>
        <div className="bg-card border border-border rounded-2xl h-[400px]">
           <div className="p-6 border-b border-border">
            <PremiumSkeleton className="h-6 w-32" />
          </div>
          <div className="p-6 space-y-6">
             {Array.from({ length: 5 }).map((_, i) => (
               <div key={i} className="flex gap-3">
                  <PremiumSkeleton variant="circle" className="h-10 w-10 shrink-0" />
                  <div className="space-y-2 flex-1">
                    <PremiumSkeleton className="h-4 w-full" />
                    <PremiumSkeleton className="h-3 w-24" />
                  </div>
               </div>
             ))}
          </div>
        </div>
      </div>
    </div>
  );
}
