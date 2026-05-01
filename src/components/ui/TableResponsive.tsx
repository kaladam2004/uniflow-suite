import React from "react";
import { cn } from "@/lib/utils";

// Column definition for data-driven mode
export interface TableColumn<T = any> {
  key: string;
  label: React.ReactNode;
  className?: string;
  render?: (value: any, row: T) => React.ReactNode;
}

interface TableResponsiveProps<T = any> {
  /** Children = render-prop / table-style usage */
  children?: React.ReactNode;
  /** Data-driven mode */
  data?: T[];
  columns?: TableColumn<T>[];
  emptyMessage?: string;
  className?: string;
}

export function TableResponsive<T extends Record<string, any>>({
  children,
  data,
  columns,
  emptyMessage = "Маълумот нест",
  className,
}: TableResponsiveProps<T>) {
  // Children mode (legacy)
  if (children) {
    return (
      <div className={cn("overflow-x-auto", className)}>
        <table className="smart-table min-w-full">{children}</table>
      </div>
    );
  }

  // Data mode
  if (!data || !columns) {
    return (
      <div className="py-12 text-center text-sm text-muted-foreground">{emptyMessage}</div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-muted-foreground">{emptyMessage}</div>
    );
  }

  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="smart-table min-w-full">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={cn(c.className)}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, idx) => (
            <tr key={(row as any).id ?? idx}>
              {columns.map((c) => {
                const value = (row as any)[c.key];
                return (
                  <td key={c.key} className={cn(c.className)}>
                    {c.render ? c.render(value, row) : value}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface TableCardProps {
  children: React.ReactNode;
  className?: string;
}

export function TableCard({ children, className }: TableCardProps) {
  return <div className={cn("block md:hidden space-y-4", className)}>{children}</div>;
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
