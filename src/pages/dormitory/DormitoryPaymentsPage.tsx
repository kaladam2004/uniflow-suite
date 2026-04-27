import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { Receipt, Download } from "lucide-react";

export default function DormitoryPaymentsPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Хобгоҳ · Пардохтҳо",
        title: "Пардохтҳои хобгоҳ",
        subtitle: "Назорати пардохти иҷораи моҳона ва қарзҳо",
      }}
      sections={[
        {
          title: "Намоиш",
          number: "01",
          bullets: [
            "Маблағи моҳона аз рӯи ҳуҷра",
            "Пардохтҳои гузашта (чек / квитансия)",
            "Қарзи ҷорӣ ва ҷарима",
          ],
        },
        {
          title: "Амалҳо",
          number: "02",
          bullets: [
            "Сабти пардохти нав",
            "Боргузории чек",
            "Содироти PDF — қабз",
            "Содироти Excel — ҳисоботи моҳона",
          ],
        },
      ]}
    />
  );
}
