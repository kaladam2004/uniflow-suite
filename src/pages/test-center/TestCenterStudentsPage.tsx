import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { Users, ClipboardList } from "lucide-react";

export default function TestCenterStudentsPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Маркази тестҳо · Иштирокчиён",
        title: "Иштирокчиёни тест",
        subtitle: "Донишҷӯёне, ки дар сесияҳои тестӣ иштирок мекунанд",
        actions: [{ to: "/test-center/sessions", label: "Сесияҳо", icon: ClipboardList }],
      }}
      sections={[
        {
          title: "Намоиш",
          number: "01",
          bullets: [
            "Ному насаб, гурӯҳ",
            "Ҳолат (фаъол / тамом / қатъ)",
            "Шумораи саволҳои ҷавобдода",
            "Натиҷаи пешакӣ",
          ],
        },
        {
          title: "Амалҳо",
          number: "02",
          bullets: [
            "Қатъ кардани сесияи донишҷӯ",
            "Дароз кардани вақт",
            "Содироти варақаи натиҷа PDF",
          ],
        },
      ]}
    />
  );
}
