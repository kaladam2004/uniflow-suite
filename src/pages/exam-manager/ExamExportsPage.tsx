import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { Download, FileText } from "lucide-react";

export default function ExamExportsPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Имтиҳонот · Содирот",
        title: "Содироти натиҷаҳо",
        subtitle: "Тайёр кардани ҳуҷҷатҳои расмӣ ва содирот",
        actions: [{ to: "/exam-manager/results", label: "Натиҷаҳо", icon: FileText }],
      }}
      sections={[
        {
          title: "Намудҳои содирот",
          number: "01",
          bullets: [
            "Ведомость (хаттӣ) PDF — барои имзо",
            "Excel — ҳамаи натиҷаҳо",
            "PDF — натиҷа барои донишҷӯ",
            "CSV — барои интеграция",
          ],
        },
        {
          title: "Гузоришҳо",
          number: "02",
          bullets: [
            "GPA аз рӯи факултет",
            "Тақсими A/B/C/D/F",
            "Шумораи retake-ҳо",
          ],
        },
      ]}
    />
  );
}
