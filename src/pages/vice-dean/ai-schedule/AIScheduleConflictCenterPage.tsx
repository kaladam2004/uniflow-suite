import { ShieldAlert } from "lucide-react";
import i18n from "@/i18n";
import { AIScheduleComingSoon } from "./AIScheduleComingSoon";

export default function AIScheduleConflictCenterPage() {
  return (
    <AIScheduleComingSoon
      icon={ShieldAlert}
      title="Маркази ихтилофҳо"
      titleRu="Центр конфликтов"
      description="Ошкоркунии автоматии бархӯрди вақт, аудитория ва омӯзгор дар тамоми ҷадвали факултет."
      descriptionRu="Автоматическое выявление конфликтов времени, аудитории и преподавателя по всему факультету."
      isRu={i18n.language === "ru"}
      bullets={[
        { tg: "Бархӯрди вақти як омӯзгор дар ду дарс", ru: "Пересечение времени одного преподавателя в двух занятиях" },
        { tg: "Як аудитория барои ду гурӯҳ ҳамзамон", ru: "Одна аудитория для двух групп одновременно" },
        { tg: "Зиёдатии сарбории ҳафтаинаи омӯзгор", ru: "Превышение недельной нагрузки преподавателя" },
        { tg: "Пешниҳоди ҳалли автоматии AI", ru: "Автоматическое AI-решение конфликта" },
      ]}
    />
  );
}
