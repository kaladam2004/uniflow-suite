import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { FileText, Download, BarChart3, Award } from "lucide-react";

/** Teacher: Reports — academic performance reports for teacher's groups. */
export default function TeacherReportsPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Омӯзгор · Гузоришҳо",
        title: "Гузоришҳои таълимии ман",
        subtitle: "Гузоришҳо аз рӯи дарсҳо, баҳоҳо ва иштироки донишҷӯён",
        actions: [
          { to: "/teacher/results", label: "Натиҷаҳо", icon: Award },
          { to: "/teacher/ratings", label: "Рейтингҳо", icon: BarChart3 },
        ],
      }}
      sections={[
        {
          title: "Гузоришҳои тайёр",
          number: "01",
          bullets: [
            "Гузориши иштирок аз рӯи гурӯҳ",
            "GPA аз рӯи фан",
            "Тақсими баҳоҳо (A/B/C/D/F)",
            "Донишҷӯёни хатарнок (зери 50)",
          ],
        },
        {
          title: "Содирот",
          number: "02",
          bullets: [
            "PDF — журнали омӯзгор",
            "Excel — рейтинги R1/R2",
            "PDF — гузориши семестр",
          ],
        },
      ]}
    />
  );
}
