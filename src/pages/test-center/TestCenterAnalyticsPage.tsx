import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { BarChart3, Download } from "lucide-react";

export default function TestCenterAnalyticsPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Маркази тестҳо · Таҳлил",
        title: "Таҳлили тестҳо",
        subtitle: "Гузоришҳо ва омори истифода",
        actions: [{ to: "/test-center/sessions", label: "Сесияҳо", icon: Download }],
      }}
      sections={[
        {
          title: "Гузоришҳо",
          number: "01",
          bullets: [
            "Тақсими натиҷаҳо (гистограмма)",
            "Саволҳои душвортарин",
            "Вақти миёнаи иҷро",
            "Таҳлил аз рӯи фан / гурӯҳ / омӯзгор",
          ],
        },
        {
          title: "Содирот",
          number: "02",
          bullets: [
            "Excel — ҳамаи натиҷаҳои сесия",
            "PDF — гузориши таҳлилӣ",
            "CSV — барои таҳлили беруна",
          ],
        },
      ]}
    />
  );
}
