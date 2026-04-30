import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface SmartPaginationProps {
  total: number;
  page: number; // 0-indexed
  pageSize: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export function SmartPagination({
  total,
  page,
  pageSize,
  onPageChange,
  className,
}: SmartPaginationProps) {
  const { t } = useTranslation();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, totalPages - 1);
  const from = total === 0 ? 0 : current * pageSize + 1;
  const to = Math.min(total, (current + 1) * pageSize);

  if (total <= pageSize) return null;

  return (
    <div className={cn("flex items-center justify-between gap-3 pt-3 text-xs", className)}>
      <div className="text-[hsl(var(--sm-text-muted))]">
        {t("pagination.showing", { from, to, total, defaultValue: `${from}–${to} аз ${total}` })}
      </div>
      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="sm"
          className="h-7 w-7 p-0"
          disabled={current === 0}
          onClick={() => onPageChange(current - 1)}
          aria-label={t("pagination.prev", { defaultValue: "Қаблӣ" })}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </Button>
        <span className="px-2 font-mono text-[11px] tabular-nums">
          {current + 1} / {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          className="h-7 w-7 p-0"
          disabled={current >= totalPages - 1}
          onClick={() => onPageChange(current + 1)}
          aria-label={t("pagination.next", { defaultValue: "Минбаъд" })}
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

export default SmartPagination;
