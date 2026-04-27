import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { GanttChartSquare, CalendarDays, Award } from "lucide-react";

export default function ExamSessionsPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Имтиҳонот · Сесияҳо",
        title: "Сесияҳои имтиҳон",
        subtitle: "Идораи сесияҳои зимистонӣ ва тобистонии имтиҳонҳо",
        actions: [
          { to: "/exam-manager/schedule", label: "Ҷадвал", icon: CalendarDays },
          { to: "/exam-manager/results", label: "Натиҷаҳо", icon: Award },
        ],
      }}
      sections={[
        {
          title: "Сесия",
          number: "01",
          bullets: [
            "Кушодан / бастани сесия",
            "Ҷадвали имтиҳонҳо аз рӯи факултет / гурӯҳ",
            "Тақсими толор ва назоратчиён",
            "Намуди (хаттӣ / даҳонӣ / тестӣ)",
          ],
        },
        {
          title: "Дастрасӣ",
          number: "02",
          bullets: [
            "Санҷиши шартнома (қарз — манъ)",
            "Санҷиши иштирок (≥ 70%)",
            "Тасдиқи декан",
            "Билети имтиҳонӣ (PDF)",
          ],
        },
      ]}
    />
  );
}
