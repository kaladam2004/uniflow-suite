import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { ClipboardList, Sparkles, Award } from "lucide-react";

export default function TestCenterSessionsPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Маркази тестҳо · Сесияҳо",
        title: "Сесияҳои тестӣ",
        subtitle: "Идораи сесияҳои фаъол ва бекоркунии онҳо",
        actions: [
          { to: "/test-center/ai-builder", label: "AI Builder", icon: Sparkles },
          { to: "/test-center/analytics", label: "Таҳлил", icon: Award },
        ],
      }}
      sections={[
        {
          title: "Сесияҳои фаъол",
          number: "01",
          bullets: [
            "Намоиши тестҳои ҷории кушода",
            "Шумораи иштирокчиён онлайн",
            "Вақти боқимонда",
            "Бастани таъҷилии сесия",
          ],
        },
        {
          title: "Бекор кардан",
          number: "02",
          bullets: [
            "Сабаби бекоркунӣ (ҳатмӣ)",
            "Огоҳнома ба ҳамаи иштирокчиён",
            "Захира кардани ҳолат барои аудит",
            "Барқарор ё нави сесия",
          ],
        },
      ]}
    />
  );
}
