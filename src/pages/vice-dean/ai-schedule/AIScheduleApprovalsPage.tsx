import { ClipboardCheck } from "lucide-react";
import i18n from "@/i18n";
import { AIScheduleComingSoon } from "./AIScheduleComingSoon";

export default function AIScheduleApprovalsPage() {
  return (
    <AIScheduleComingSoon
      icon={ClipboardCheck}
      title="Тасдиқ ва мувофиқа"
      titleRu="Согласование"
      description="Гардиши тасдиқи ҷадвали нав пеш аз интишор — аз тарафи муовини декан ва кафедраҳо."
      descriptionRu="Процесс согласования нового расписания перед публикацией — зам. декана и кафедры."
      isRu={i18n.language === "ru"}
    />
  );
}
