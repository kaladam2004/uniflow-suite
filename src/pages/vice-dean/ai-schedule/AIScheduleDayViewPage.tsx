import { CalendarClock } from "lucide-react";
import i18n from "@/i18n";
import { AIScheduleComingSoon } from "./AIScheduleComingSoon";

export default function AIScheduleDayViewPage() {
  return (
    <AIScheduleComingSoon
      icon={CalendarClock}
      title="Намоиши рӯз"
      titleRu="Вид дня"
      description="Ҷадвали як рӯз бо ҳамаи дарсҳо, аудиторияҳо ва омӯзгорони банду баст."
      descriptionRu="Расписание одного дня со всеми занятиями, аудиториями и занятыми преподавателями."
      isRu={i18n.language === "ru"}
    />
  );
}
