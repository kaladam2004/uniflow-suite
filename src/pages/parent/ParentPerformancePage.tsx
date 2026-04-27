import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { GraduationCap, BarChart3 } from "lucide-react";

export default function ParentPerformancePage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Волидайн · Натиҷаҳо",
        title: "Натиҷаҳои таҳсили фарзанд",
        subtitle: "Баҳоҳои семестрӣ, рейтинг ва GPA",
        actions: [{ to: "/parent/transcript", label: "Транскрипт", icon: BarChart3 }],
      }}
      sections={[
        {
          title: "Намоиш",
          number: "01",
          bullets: [
            "Баҳоҳои R1 ва R2 аз рӯи фан",
            "Натиҷаи имтиҳон + бал",
            "Балли финал = ((R1+R2)/4-1)+(E/2+1)",
            "Ҳарфи натиҷа: A / B / C / D / F",
          ],
        },
        {
          title: "GPA",
          number: "02",
          bullets: [
            "GPA семестрӣ ва кумулятивӣ",
            "Қиёс бо миёнаи гурӯҳ",
            "Динамика аз семестр ба семестр",
          ],
        },
      ]}
    />
  );
}
