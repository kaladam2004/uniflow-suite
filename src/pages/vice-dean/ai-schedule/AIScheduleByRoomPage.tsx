import { Presentation } from "lucide-react";
import i18n from "@/i18n";
import { AIScheduleComingSoon } from "./AIScheduleComingSoon";

export default function AIScheduleByRoomPage() {
  return (
    <AIScheduleComingSoon
      icon={Presentation}
      title="Намоиши аудиторияҳо"
      titleRu="По аудиториям"
      description="Ҳолати банду басти ҳар аудитория дар тӯли ҳафта, барои пешгирии бархӯрд."
      descriptionRu="Загруженность каждой аудитории в течение недели для предотвращения конфликтов."
      isRu={i18n.language === "ru"}
    />
  );
}
