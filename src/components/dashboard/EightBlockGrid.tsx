import React from "react";
import { cn } from "@/lib/utils";

interface EightBlockGridProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export function EightBlockGrid({ children, className, ...props }: EightBlockGridProps) {
  return (
    <div 
      className={cn(
        "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6",
        className
      )} 
      {...props}
    >
      {children}
    </div>
  );
}
