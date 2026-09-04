import { CalendarRange } from "lucide-react";
import i18n from "@/i18n";
import { AIScheduleComingSoon } from "./AIScheduleComingSoon";

export default function AIScheduleWeekViewPage() {
  return (
    <AIScheduleComingSoon
      icon={CalendarRange}
      title="Намоиши ҳафта"
      titleRu="Вид недели"
      description="Ҷадвали пурраи ҳафтаина барои ҳамаи гурӯҳҳо, омӯзгорон ва аудиторияҳо дар як назар."
      descriptionRu="Полное недельное расписание для всех групп, преподавателей и аудиторий в одном виде."
      isRu={i18n.language === "ru"}
    />
  );
}
