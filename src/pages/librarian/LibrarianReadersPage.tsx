import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { Users, BookMarked } from "lucide-react";

export default function LibrarianReadersPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Китобхона · Хонандагон",
        title: "Хонандагон",
        subtitle: "Донишҷӯён ва омӯзгорон ҳамчун хонандагони китобхона",
        actions: [{ to: "/librarian/loans", label: "Қарзҳо", icon: BookMarked }],
      }}
      sections={[
        {
          title: "Профили хонанда",
          number: "01",
          bullets: [
            "Ному насаб, гурӯҳ / кафедра",
            "Карти хонанда (рақам + QR)",
            "Таърихи қарзҳо",
            "Қарзҳои ҷорӣ ва ҷаримаҳо",
          ],
        },
        {
          title: "Амалҳо",
          number: "02",
          bullets: [
            "Сохтани карти нав",
            "Бастан / кушодани ҳисоб",
            "Содироти таърих ба PDF",
          ],
        },
      ]}
    />
  );
}
