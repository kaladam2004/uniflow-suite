import { ListChecks } from "lucide-react";
import i18n from "@/i18n";
import { AIScheduleComingSoon } from "./AIScheduleComingSoon";

export default function AIScheduleRulesPage() {
  return (
    <AIScheduleComingSoon
      icon={ListChecks}
      title="Қоидаҳо ва маҳдудиятҳо"
      titleRu="Правила и ограничения"
      description="Маҳдудиятҳое, ки генератори AI ҳангоми сохтани ҷадвал бояд риоя кунад (CSP constraints)."
      descriptionRu="Ограничения, которые AI-генератор должен соблюдать при построении расписания (CSP constraints)."
      isRu={i18n.language === "ru"}
      bullets={[
        { tg: "Ҳадди аксар соат дар як рӯз барои омӯзгор", ru: "Максимум часов в день для преподавателя" },
        { tg: "Танаффуси ҳатмии байни ду дарс", ru: "Обязательный перерыв между занятиями" },
        { tg: "Мутобиқати намуди аудитория ва фан (лаб/лексия)", ru: "Соответствие типа аудитории и предмета (лаб/лекция)" },
        { tg: "Рӯзҳои озод барои омӯзгорони бо шартнома", ru: "Свободные дни для внештатных преподавателей" },
      ]}
    />
  );
}
