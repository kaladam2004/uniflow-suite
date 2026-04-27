import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { Archive, Search, Download } from "lucide-react";

export default function RegistrarArchivesPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Дафтари сабт · Бойгонӣ",
        title: "Бойгонии электронӣ",
        subtitle: "Ҳамаи фармонҳо, парвандаҳо ва ҳуҷҷатҳои донишҷӯён",
        actions: [
          { to: "/registrar/transcripts", label: "Транскриптҳо", icon: Download },
        ],
      }}
      sections={[
        {
          title: "Сохтори бойгонӣ",
          number: "01",
          bullets: [
            "Аз рӯи сол → факултет → гурӯҳ → донишҷӯ",
            "Парвандаи донишҷӯ (ҳамаи ҳуҷҷатҳо)",
            "Фармонҳо аз рӯи навъ ва сол",
            "Дипломҳо ва замимаҳо",
          ],
        },
        {
          title: "Ҷустуҷӯ",
          number: "02",
          bullets: [
            "Ҷустуҷӯ аз рӯи ном, ID, рақами шиноснома",
            "Филтр аз рӯи факултет / сол / ҳолат",
            "Содироти PDF / ZIP",
            "Логи кушодани ҳуҷҷат (audit)",
          ],
        },
      ]}
    />
  );
}
