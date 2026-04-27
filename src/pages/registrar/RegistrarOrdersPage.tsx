import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { ClipboardList, FileText, Plus } from "lucide-react";

export default function RegistrarOrdersPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Дафтари сабт · Фармонҳо",
        title: "Идораи фармонҳо",
        subtitle: "Эҷод, тасдиқ ва бойгонии фармонҳои таълимӣ",
        actions: [
          { to: "/registrar/admission", label: "Қабули нав", icon: Plus },
          { to: "/registrar/archives", label: "Бойгонӣ", icon: FileText },
        ],
      }}
      sections={[
        {
          title: "Намудҳои фармон",
          number: "01",
          bullets: [
            "Қабул ба курси якум",
            "Гузариш аз курс ба курс",
            "Ихроҷ / танаффус / барқароршавӣ",
            "Гузариш ба гурӯҳ / факултети дигар",
            "Хатм ва супоридани диплом",
          ],
        },
        {
          title: "Гардиши кор",
          number: "02",
          bullets: [
            "Лоиҳаи фармон → тасдиқи декан → имзои ректор",
            "Шумораи рақам ва санаи имзо",
            "PDF-и расмӣ + чопи коғазӣ",
            "Содирот ба бойгонӣ",
          ],
          link: { to: "/registrar/archives", label: "Бойгонӣ" },
        },
      ]}
    />
  );
}
