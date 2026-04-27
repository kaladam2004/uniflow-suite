import JournalPage from "@/pages/JournalPage";
import { SmartCard } from "@/components/smart";

/**
 * HOD: department-linked journals view.
 * Прямо встраивает существующий JournalPage чтобы заведующий кафедрой видел
 * все журналы своих преподавателей в новом Smart shell.
 */
export default function HodJournalsPage() {
  return (
    <div className="space-y-4">
      <SmartCard title="Журналҳои кафедра" number="01">
        <p className="text-[13px] text-[hsl(var(--sm-text-muted))]">
          Журналҳои электронии ҳамаи омӯзгорон ва гурӯҳҳои кафедра. Шумо метавонед
          иштирок, баҳоҳо ва вазифаҳои хонагиро дида бароед.
        </p>
      </SmartCard>
      <JournalPage />
    </div>
  );
}
