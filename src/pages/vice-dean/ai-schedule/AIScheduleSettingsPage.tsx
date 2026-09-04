import { Settings as SettingsIcon } from "lucide-react";
import i18n from "@/i18n";
import { AIScheduleComingSoon } from "./AIScheduleComingSoon";

export default function AIScheduleSettingsPage() {
  return (
    <AIScheduleComingSoon
      icon={SettingsIcon}
      title="Танзимоти ҷадвал"
      titleRu="Настройки расписания"
      description="Танзими давомнокии дарс, танаффусҳо, соатҳои кории факултет ва слот-ҳои вақт."
      descriptionRu="Настройка длительности занятий, перерывов, рабочих часов факультета и временных слотов."
      isRu={i18n.language === "ru"}
    />
  );
}
