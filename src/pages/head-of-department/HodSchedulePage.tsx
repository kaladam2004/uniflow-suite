import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { CalendarDays, Filter, Download, Presentation } from "lucide-react";

/** HOD: Department schedule — view and filter all classes of the department. */
export default function HodSchedulePage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Кафедра · Ҷадвал",
        title: "Ҷадвали кафедра",
        subtitle: "Ҷадвали умумии дарсҳои омӯзгорон ва гурӯҳҳои кафедра",
        actions: [
          { to: "/hod/loads", label: "Боргузориҳо", icon: Presentation },
          { to: "/schedule", label: "Ҷадвали умумӣ", icon: CalendarDays },
        ],
      }}
      sections={[
        {
          title: "Тарзи истифода",
          number: "01",
          description:
            "Ҷадвали ҳамаи дарсҳои омӯзгорони кафедра аз рӯи рӯз/ҳафта. Воситаҳо барои назорати банди ва тағйир додани вақтҳои бархӯрд.",
          bullets: [
            "Намоиш аз рӯи омӯзгор / гурӯҳ / фан",
            "Филтр аз рӯи рӯзи ҳафта ва шифт",
            "Намоиши конфликтҳо ва бархӯрдҳо",
            "Содирот ба PDF ва Excel",
          ],
          link: { to: "/schedule", label: "Кушодани ҷадвали умумӣ" },
        },
        {
          title: "Воситаҳо",
          number: "02",
          bullets: [
            "Гузаронидани дарси резервӣ",
            "Тағйири толор / вақт",
            "Огоҳнома ба омӯзгор",
            "Логи тағйирот (audit)",
          ],
        },
      ]}
    />
  );
}
