import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { ClipboardList, Download, BarChart3 } from "lucide-react";

export default function LibrarianReportsPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Китобхона · Гузоришҳо",
        title: "Гузоришҳои китобхона",
        subtitle: "Омор ва содироти маълумоти китобхона",
        actions: [{ to: "/librarian/catalog", label: "Каталог", icon: BarChart3 }],
      }}
      sections={[
        {
          title: "Гузоришҳо",
          number: "01",
          bullets: [
            "Китобҳои сербоздид (топ-50)",
            "Хонандагони фаъол",
            "Қарзҳои даргузашта",
            "Боргириҳои PDF аз каталог",
          ],
        },
        {
          title: "Содирот",
          number: "02",
          bullets: [
            "Excel — омори семестрӣ",
            "PDF — гузориши солона",
            "CSV — рӯйхати китобҳо",
          ],
        },
      ]}
    />
  );
}
