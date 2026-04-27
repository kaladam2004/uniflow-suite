import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { FileCheck, Receipt } from "lucide-react";

export default function CuratorContractsPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Куратор · Шартномаҳо",
        title: "Шартномаҳои донишҷӯёни ман",
        subtitle: "Назорати пардохт ва ҳолати шартномаҳо",
        actions: [{ to: "/contracts", label: "Шартномаҳои умумӣ", icon: Receipt }],
      }}
      sections={[
        {
          title: "Намоиш",
          number: "01",
          bullets: [
            "Ҳолати шартнома: пардохт / қисман / қарзи пардохт",
            "Санаи охирини пардохт",
            "Чек / квитансияҳои боргузошта",
            "Донишҷӯёни блокшуда (қарзи зиёд)",
          ],
        },
        {
          title: "Амалҳо",
          number: "02",
          bullets: [
            "Тасдиқ / рад кардани чек",
            "Дастуроти пардохт ба донишҷӯ",
            "Содироти ҳисоботи қарз ба PDF",
          ],
        },
      ]}
    />
  );
}
