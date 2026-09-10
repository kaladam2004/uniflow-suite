import React from "react";
import { Badge } from "@/components/ui/badge";

export type StatusType =
  | "draft"
  | "submitted"
  | "approved"
  | "rejected"
  | "active"
  | "inactive"
  | "pending"
  | "completed"
  | "failed"
  | "warning";

interface StatusBadgeProps {
  status: StatusType;
  label?: string;
}

const STATUS_CONFIG: Record<
  StatusType,
  { variant: "default" | "secondary" | "destructive" | "outline"; className: string }
> = {
  draft: { variant: "secondary", className: "bg-gray-100 text-gray-800" },
  submitted: { variant: "outline", className: "border-yellow-300 text-yellow-700" },
  approved: { variant: "default", className: "bg-green-600 text-white" },
  rejected: { variant: "destructive", className: "bg-red-600 text-white" },
  active: { variant: "default", className: "bg-blue-600 text-white" },
  inactive: { variant: "secondary", className: "bg-gray-100 text-gray-600" },
  pending: { variant: "outline", className: "border-orange-300 text-orange-700" },
  completed: { variant: "default", className: "bg-emerald-600 text-white" },
  failed: { variant: "destructive", className: "bg-red-500 text-white" },
  warning: { variant: "outline", className: "border-amber-300 text-amber-700" },
};

const STATUS_LABELS: Record<StatusType, string> = {
  draft: "Ишарра",
  submitted: "Ирсол шуд",
  approved: "Тасдиқ шуд",
  rejected: "Рад шуд",
  active: "Фаъол",
  inactive: "Ғайрифаъол",
  pending: "Дар интизор",
  completed: "Булуғ ёфт",
  failed: "Шикаст хӯрд",
  warning: "Огоҳӣ",
};

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.inactive;
  const displayLabel = label || STATUS_LABELS[status];

  return (
    <Badge variant={config.variant} className={`${config.className} text-xs font-medium`}>
      {displayLabel}
    </Badge>
  );
}

/**
 * Utility: Get badge color for any status string
 */
export function getStatusBadgeClass(
  status: string
): "default" | "secondary" | "destructive" | "outline" {
  const normalized = status?.toLowerCase() || "inactive";
  if (normalized.includes("approv")) return "default";
  if (normalized.includes("reject")) return "destructive";
  if (normalized.includes("submit")) return "outline";
  if (normalized.includes("draft")) return "secondary";
  return "outline";
}
