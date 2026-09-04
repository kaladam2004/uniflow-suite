import { History } from "lucide-react";
import i18n from "@/i18n";
import { AIScheduleComingSoon } from "./AIScheduleComingSoon";

export default function AIScheduleHistoryPage() {
  return (
    <AIScheduleComingSoon
      icon={History}
      title="Таърихи тағйирот"
      titleRu="История изменений"
      description="Ҳама тағйироти ҷадвал бо сана, муаллифи тағйирот ва сабаб — барои audit trail-и пурра."
      descriptionRu="Полная история изменений расписания с датой, автором и причиной — audit trail."
      isRu={i18n.language === "ru"}
    />
  );
}
