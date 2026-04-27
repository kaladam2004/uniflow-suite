import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { ClipboardCheck, AlertTriangle } from "lucide-react";

export default function ExamEligibilityPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Имтиҳонот · Иҷозат",
        title: "Санҷиши иҷозати супоридан",
        subtitle: "Назорати донишҷӯёне, ки ба имтиҳон роҳ дода мешаванд",
        actions: [{ to: "/exam-manager/sessions", label: "Сесияҳо", icon: AlertTriangle }],
      }}
      sections={[
        {
          title: "Меъёрҳо",
          number: "01",
          bullets: [
            "Шартнома — пардохтшуда (бе қарз)",
            "Иштирок — ≥ 70%",
            "Рейтинги R1+R2 — ≥ 26",
            "Тасдиқи куратор / декан",
          ],
        },
        {
          title: "Амалҳо",
          number: "02",
          bullets: [
            "Намоиши донишҷӯёни манъшуда + сабаб",
            "Иҷозати истисноӣ (бо қарори декан)",
            "Содироти рӯйхати супорандагон ба PDF",
          ],
        },
      ]}
    />
  );
}
