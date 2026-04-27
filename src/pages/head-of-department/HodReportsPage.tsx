import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { FileText, Download, BarChart3 } from "lucide-react";

export default function HodReportsPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Кафедра · Гузоришҳо",
        title: "Гузоришҳои кафедра",
        subtitle: "Гузоришҳо ва содироти маълумот барои кафедра",
        actions: [
          { to: "/hod/performance", label: "Натиҷаҳо", icon: BarChart3 },
        ],
      }}
      sections={[
        {
          title: "Гузоришҳои дастрас",
          number: "01",
          bullets: [
            "Натиҷаҳои семестр аз рӯи омӯзгор",
            "GPA аз рӯи фан ва гурӯҳ",
            "Иҷроиши боргузории таълимӣ",
            "Хатогиҳои силлабус ва тасдиқҳо",
          ],
        },
        {
          title: "Содирот",
          number: "02",
          bullets: [
            "PDF — гузориши умумии кафедра",
            "Excel — баҳоҳо аз рӯи омӯзгор",
            "CSV — рӯйхати омӯзгорон",
          ],
        },
      ]}
    />
  );
}
