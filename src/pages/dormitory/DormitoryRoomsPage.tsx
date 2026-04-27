import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { BedDouble, Users } from "lucide-react";

export default function DormitoryRoomsPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Хобгоҳ · Ҳуҷраҳо",
        title: "Ҳуҷраҳо ва ҷойҳои хоб",
        subtitle: "Идоракунии тамоми ҳуҷраҳо ва ҷойи бистар",
        actions: [{ to: "/dormitory-manager/residents", label: "Сокинон", icon: Users }],
      }}
      sections={[
        {
          title: "Маълумоти ҳуҷра",
          number: "01",
          bullets: [
            "Рақам, қават, бино",
            "Иқтидор (адади ҷойи бистар)",
            "Ҳолат (озод / ишғол / таъмир)",
            "Намуди (стандартӣ / люкс)",
          ],
        },
        {
          title: "Амалҳо",
          number: "02",
          bullets: [
            "Тақсими ҷой ба донишҷӯ",
            "Гузарондан ба ҳуҷраи дигар",
            "Бастан барои таъмир",
            "Логи ҳаракат (audit)",
          ],
        },
      ]}
    />
  );
}
