import { SmartFeaturePage } from "@/pages/_shared/SmartFeaturePage";
import { Award, Mic } from "lucide-react";

export default function ExamOralEntryPage() {
  return (
    <SmartFeaturePage
      hero={{
        eyebrow: "Имтиҳонот · Даҳонӣ",
        title: "Воридкунии натиҷаҳои имтиҳони даҳонӣ",
        subtitle: "Шакли махсус барои сабти балҳои имтиҳони даҳонӣ",
        actions: [{ to: "/exam-manager/results", label: "Ҳамаи натиҷаҳо", icon: Award }],
      }}
      sections={[
        {
          title: "Гардиш",
          number: "01",
          bullets: [
            "Интихоби сесия → фан → гурӯҳ",
            "Намоиши донишҷӯёни иҷозатдор",
            "Воридкунии бал (0-100) ва шарҳ",
            "Имзои электронии комиссия",
          ],
        },
        {
          title: "Маҳдудиятҳо",
          number: "02",
          bullets: [
            "Танҳо барои донишҷӯёни иҷозатдор",
            "Бал танҳо як маротиба ворид мешавад",
            "Тағйир — танҳо бо ризояти декан + audit",
          ],
        },
      ]}
    />
  );
}
