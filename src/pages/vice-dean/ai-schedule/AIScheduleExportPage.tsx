import { Download } from "lucide-react";
import i18n from "@/i18n";
import { AIScheduleComingSoon } from "./AIScheduleComingSoon";

export default function AIScheduleExportPage() {
  return (
    <AIScheduleComingSoon
      icon={Download}
      title="Экспорт / Чоп"
      titleRu="Экспорт / Печать"
      description="Содироти ҷадвал ба PDF, Excel ё чопи мустақим — барои гурӯҳ, омӯзгор ё тамоми факултет."
      descriptionRu="Экспорт расписания в PDF, Excel или прямая печать — по группе, преподавателю или всему факультету."
      isRu={i18n.language === "ru"}
    />
  );
}
