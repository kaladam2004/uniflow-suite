import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { RotateCcw, Clock } from "lucide-react";

export default function ExamRetakesPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Имтиҳонот · Қайтасупорӣ",
        title: "Имтиҳонҳои қайта (retake)",
        subtitle: "Идораи қайтасупории фанҳои афтидашуда",
        actions: [{ to: "/exam-manager/sessions", label: "Сесияҳо", icon: Clock }],
      }}
      sections={[
        {
          title: "Қоида",
          number: "01",
          bullets: [
            "Танҳо донишҷӯёни «F» (зери 50)",
            "≤ 3 кӯшиши қайта",
            "Пардохти иловагӣ",
            "Бо иҷозати декан",
          ],
        },
        {
          title: "Гардиш",
          number: "02",
          bullets: [
            "Дархости донишҷӯ → пардохт",
            "Тасдиқи декан",
            "Тақсими сесияи қайта",
            "Воридкунии натиҷаи нав",
          ],
        },
      ]}
    />
  );
}
