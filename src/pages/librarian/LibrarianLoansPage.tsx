import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { BookOpen, ClipboardList, Plus } from "lucide-react";

export default function LibrarianLoansPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Китобхона · Қарзҳо",
        title: "Қарзҳои ҷории китобҳо",
        subtitle: "Назорати додан/гирифтани китобҳо аз донишҷӯён ва омӯзгорон",
        actions: [{ to: "/librarian/catalog", label: "Каталог", icon: ClipboardList }],
      }}
      sections={[
        {
          title: "Гардиш",
          number: "01",
          bullets: [
            "Додани китоб (бо QR / штрих-код)",
            "Бозгардондан + санҷиши ҳолат",
            "Дароз кардани муҳлат",
            "Ҷарима барои таъхир",
          ],
        },
        {
          title: "Назорат",
          number: "02",
          bullets: [
            "Қарзҳои даргузашта",
            "Хонандагони фаъол",
            "Китобҳои гум / ҷарима",
            "Содироти ҳисобот ба Excel",
          ],
        },
      ]}
    />
  );
}
