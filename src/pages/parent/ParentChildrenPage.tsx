import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { Users, GraduationCap } from "lucide-react";

export default function ParentChildrenPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Волидайн · Фарзандон",
        title: "Фарзандони ман",
        subtitle: "Рӯйхати фарзандоне, ки ба ҳисоби шумо пайваст шудаанд",
        actions: [{ to: "/parent/performance", label: "Натиҷаҳои таҳсил", icon: GraduationCap }],
      }}
      sections={[
        {
          title: "Маълумоти фарзанд",
          number: "01",
          bullets: [
            "Расм, ному насаб, ID-и донишҷӯ",
            "Факултет / гурӯҳ / курс",
            "GPA-и ҷорӣ ва ҳолати шартнома",
            "Огоҳии охирин аз куратор",
          ],
        },
        {
          title: "Амалҳо",
          number: "02",
          bullets: [
            "Кушодани панели пурраи фарзанд",
            "Пайвасти фарзанди нав (бо рамзи яккарата)",
            "Дархости тамос бо куратор",
          ],
        },
      ]}
    />
  );
}
