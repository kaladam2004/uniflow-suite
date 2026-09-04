import { BarChart3 } from "lucide-react";
import i18n from "@/i18n";
import { AIScheduleComingSoon } from "./AIScheduleComingSoon";

export default function AIScheduleReportsPage() {
  return (
    <AIScheduleComingSoon
      icon={BarChart3}
      title="Ҳисоботҳо"
      titleRu="Отчёты"
      description="Ҳисоботи таҳлилӣ дар бораи пӯшиши ҷадвал, сарбории аудиторияҳо ва самаранокии банақшагирӣ."
      descriptionRu="Аналитические отчёты по покрытию расписания, загрузке аудиторий и эффективности планирования."
      isRu={i18n.language === "ru"}
    />
  );
}
