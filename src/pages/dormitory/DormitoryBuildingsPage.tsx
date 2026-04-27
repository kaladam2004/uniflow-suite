import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { Home, BedDouble, Plus } from "lucide-react";

export default function DormitoryBuildingsPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Хобгоҳ · Биноҳо",
        title: "Биноҳои хобгоҳ",
        subtitle: "Идоракунии биноҳои хобгоҳ ва иқтидори онҳо",
        actions: [
          { to: "/dormitory-manager/rooms", label: "Ҳуҷраҳо", icon: BedDouble },
        ],
      }}
      sections={[
        {
          title: "Маълумоти бино",
          number: "01",
          bullets: [
            "Рақам / ном / суроға",
            "Шумораи қаватҳо ва ҳуҷраҳо",
            "Иқтидори умумӣ vs ҷойгиршуда",
            "Намуди (мардона / занона / омехта)",
          ],
        },
        {
          title: "Амалҳо",
          number: "02",
          bullets: [
            "Илова кардани бинои нав",
            "Идоракунии қаватҳо",
            "Боргузории нақшаи ошёна",
          ],
        },
      ]}
    />
  );
}
