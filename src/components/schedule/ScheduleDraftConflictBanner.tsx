import { AlertTriangle } from "lucide-react";
import type { ScheduleDraftConflict } from "@/hooks/useScheduleDraftConflicts";

const STATUS_LABEL: Record<ScheduleDraftConflict["status"], string> = {
  pending_approval: "интизори тасдиқ",
  approved: "тасдиқшуда, ҳанӯз нашрнашуда",
};

/** Compact inline warning for the legacy direct-write schedule pages — see
 *  useScheduleDraftConflicts.ts for the rationale. */
export function ScheduleDraftConflictBanner({ conflict }: { conflict: ScheduleDraftConflict }) {
  return (
    <div
      className="flex items-center gap-2 rounded-lg px-3 py-2 text-[11.5px] font-medium"
      style={{ background: "hsl(38 92% 50% / 0.1)", color: "hsl(32 95% 30%)", border: "1px solid hsl(38 92% 50% / 0.25)" }}
    >
      <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
      <span>
        Лоиҳаи AI Ҷадвал (версияи №{conflict.version_no}, {STATUS_LABEL[conflict.status]}) барои ин гурӯҳ мавҷуд аст — тағйироти шумо дар ин ҷо метавонанд ҳангоми нашри он бекор карда шаванд.
      </span>
    </div>
  );
}
