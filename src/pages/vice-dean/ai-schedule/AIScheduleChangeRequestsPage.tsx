import { ClipboardEdit } from "lucide-react";
import i18n from "@/i18n";
import { AIScheduleComingSoon } from "./AIScheduleComingSoon";

export default function AIScheduleChangeRequestsPage() {
  return (
    <AIScheduleComingSoon
      icon={ClipboardEdit}
      title="Талаботи ислоҳот"
      titleRu="Запросы на изменение"
      description="Дархостҳои омӯзгорон ва кафедраҳо барои тағйир додани вақт, аудитория ё дарс."
      descriptionRu="Запросы преподавателей и кафедр на изменение времени, аудитории или занятия."
      isRu={i18n.language === "ru"}
    />
  );
}
