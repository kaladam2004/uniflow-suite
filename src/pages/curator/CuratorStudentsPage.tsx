import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { Users, GraduationCap, FileText, ChevronRight } from "lucide-react";

/** Curator: Students of curated group(s). */
export default function CuratorStudentsPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Куратор · Донишҷӯён",
        title: "Донишҷӯёни ман",
        subtitle: "Рӯйхати пурраи донишҷӯёни гурӯҳҳои таҳти назорат",
        actions: [
          { to: "/students", label: "Профилҳои донишҷӯ", icon: GraduationCap },
        ],
      }}
      sections={[
        {
          title: "Воситаҳо",
          number: "01",
          bullets: [
            "Рӯйхат бо акс, сурат, ID, гурӯҳ ва GPA",
            "Филтр аз рӯи курс / гурӯҳ / шартнома",
            "Гузаштан ба профили донишҷӯ (1 клик)",
            "Содироти PDF рӯйхати гурӯҳ",
          ],
          link: { to: "/students", label: "Кушодани рӯйхат" },
        },
        {
          title: "Маълумоти намоишшаванда",
          number: "02",
          bullets: [
            "Иштирок (% дар семестр)",
            "Рейтингҳои R1/R2",
            "Шартнома (ҳолати пардохт)",
            "Огоҳии волидайн (рӯзи охирин)",
          ],
        },
      ]}
    />
  );
}
