import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { FileCheck, Receipt } from "lucide-react";

export default function ParentContractsPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Волидайн · Шартнома",
        title: "Шартномаи таълимии фарзанд",
        subtitle: "Дидани ҳолати пардохт ва шартномаи таҳсил",
        actions: [{ to: "/contracts", label: "Шартномаи пурра", icon: Receipt }],
      }}
      sections={[
        {
          title: "Маълумот",
          number: "01",
          bullets: [
            "Маблағи умумӣ ва тақсим аз рӯи семестр",
            "Маблағи пардохтшуда / қарз",
            "Санаи охирини пардохт",
            "Чек / квитансияҳо",
          ],
        },
        {
          title: "Амалҳо",
          number: "02",
          bullets: [
            "Боргузории чеки нав",
            "Содироти PDF-и шартнома",
            "Дархост ба молия",
          ],
        },
      ]}
    />
  );
}
