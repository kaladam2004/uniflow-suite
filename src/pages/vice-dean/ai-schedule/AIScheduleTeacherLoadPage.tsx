import { BriefcaseBusiness } from "lucide-react";
import i18n from "@/i18n";
import { AIScheduleComingSoon } from "./AIScheduleComingSoon";

export default function AIScheduleTeacherLoadPage() {
  return (
    <AIScheduleComingSoon
      icon={BriefcaseBusiness}
      title="Сарбории омӯзгорон"
      titleRu="Нагрузка преподавателей"
      description="Сарбории соатии ҳар омӯзгор дар муқоиса бо меъёри кафедра — барои тавозуни ҷадвал."
      descriptionRu="Часовая нагрузка каждого преподавателя в сравнении с нормой кафедры — для баланса расписания."
      isRu={i18n.language === "ru"}
    />
  );
}
