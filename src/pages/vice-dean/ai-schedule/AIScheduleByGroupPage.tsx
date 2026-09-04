import { Users2 } from "lucide-react";
import i18n from "@/i18n";
import { AIScheduleComingSoon } from "./AIScheduleComingSoon";

export default function AIScheduleByGroupPage() {
  return (
    <AIScheduleComingSoon
      icon={Users2}
      title="Намоиши гурӯҳҳо"
      titleRu="По группам"
      description="Ҷадвали дарсӣ аз рӯи ҳар гурӯҳ, бо имконияти муқоисаи борҳо дар байни гурӯҳҳо."
      descriptionRu="Расписание в разрезе каждой группы, с возможностью сравнения нагрузки между группами."
      isRu={i18n.language === "ru"}
    />
  );
}
