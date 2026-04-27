import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { Users, BedDouble, FileText } from "lucide-react";

export default function DormitoryResidentsPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Хобгоҳ · Сокинон",
        title: "Сокинони ҳозираи хобгоҳ",
        subtitle: "Донишҷӯёне, ки ҳоло дар хобгоҳ зиндагӣ мекунанд",
        actions: [
          { to: "/dormitory-manager/applications", label: "Дархостҳо", icon: FileText },
          { to: "/dormitory-manager/rooms", label: "Ҳуҷраҳо", icon: BedDouble },
        ],
      }}
      sections={[
        {
          title: "Маълумот",
          number: "01",
          bullets: [
            "Ному насаб, гурӯҳ, факултет",
            "Ҳуҷраи ҷойгиршуда",
            "Санаи воридшавӣ ва шартнома",
            "Ҳолати пардохт",
          ],
        },
        {
          title: "Амалҳо",
          number: "02",
          bullets: [
            "Кӯчондан ба ҳуҷраи дигар",
            "Бекор кардани шартномаи иқомат",
            "Содироти PDF — карти сокин",
          ],
        },
      ]}
    />
  );
}
