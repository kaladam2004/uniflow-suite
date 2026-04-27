import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { UserPlus, Users, FileText } from "lucide-react";

export default function RegistrarAdmissionPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Дафтари сабт · Қабул",
        title: "Қабули донишҷӯи нав",
        subtitle: "Бақайдгирии донишҷӯи нав ва тақсими ӯ ба гурӯҳ",
        actions: [
          { to: "/registrar/students", label: "Рӯйхати донишҷӯён", icon: Users },
          { to: "/registrar/orders", label: "Фармонҳо", icon: FileText },
        ],
      }}
      sections={[
        {
          title: "Маълумоти ҳатмӣ",
          number: "01",
          bullets: [
            "Ному насаб (тоҷикӣ + русӣ)",
            "Шиносномаи миллӣ + JSHSHIR",
            "Факултет / гурӯҳ / шакли таҳсил",
            "Шакли пардохт (буҷет / шартномавӣ)",
          ],
        },
        {
          title: "Қадамҳо",
          number: "02",
          bullets: [
            "Эҷоди ҳисоби корбар + парол",
            "Боргузории ҳуҷҷатҳо (PDF / расм)",
            "Эҷоди фармони қабул",
            "Огоҳнома ба декан ва куратор",
          ],
        },
      ]}
    />
  );
}
