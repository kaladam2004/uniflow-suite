import { GraduationCap } from "lucide-react";
import i18n from "@/i18n";
import { AIScheduleComingSoon } from "./AIScheduleComingSoon";

export default function AIScheduleByTeacherPage() {
  return (
    <AIScheduleComingSoon
      icon={GraduationCap}
      title="Намоиши омӯзгорон"
      titleRu="По преподавателям"
      description="Ҷадвали шахсии ҳар омӯзгор бо сарбории умумӣ ва вақтҳои озод."
      descriptionRu="Личное расписание каждого преподавателя с общей нагрузкой и свободными окнами."
      isRu={i18n.language === "ru"}
    />
  );
}
