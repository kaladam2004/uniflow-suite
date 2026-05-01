import React from "react";
import { cn } from "@/lib/utils";

interface TableResponsiveProps {
  children: React.ReactNode;
  className?: string;
}

export function TableResponsive({ children, className }: TableResponsiveProps) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="smart-table min-w-full">
        {children}
      </table>
    </div>
  );
}

interface TableCardProps {
  children: React.ReactNode;
  className?: string;
}

export function TableCard({ children, className }: TableCardProps) {
  return (
    <div className={cn("block md:hidden space-y-4", className)}>
      {children}
    </div>
  );
}

interface TableRowCardProps {
  children: React.ReactNode;
  className?: string;
}

export function TableRowCard({ children, className }: TableRowCardProps) {
  return (
    <div className={cn("bg-card border border-border rounded-lg p-4 space-y-3", className)}>
      {children}
    </div>
  );
}

interface TableCellCardProps {
  label: string;
  value: React.ReactNode;
  className?: string;
}

export function TableCellCard({ label, value, className }: TableCellCardProps) {
  return (
    <div className={cn("flex justify-between items-center", className)}>
      <span className="text-sm font-medium text-muted-foreground">{label}:</span>
      <span className="text-sm font-medium">{value}</span>
    </div>
  );
}