// Premium card with optional hover, padding, header.
import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PremiumCardProps {
  hover?: boolean;
  flat?: boolean;
  padding?: "none" | "sm" | "md" | "lg";
  className?: string;
  children: ReactNode;
}

const padMap = { none: "", sm: "p-4", md: "p-6", lg: "p-8" } as const;

export function PremiumCard({ hover, flat, padding = "md", className, children }: PremiumCardProps) {
  return (
    <div
      className={cn(
        flat ? "premium-card-flat" : "premium-card",
        hover && "premium-card-hover",
        padMap[padding],
        className,
      )}
    >
      {children}
    </div>
  );
}
