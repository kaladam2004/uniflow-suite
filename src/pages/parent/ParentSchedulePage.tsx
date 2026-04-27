import SchedulePage from "@/pages/SchedulePage";
import { SmartCard } from "@/components/smart";

export default function ParentSchedulePage() {
  return (
    <div className="space-y-4">
      <SmartCard title="Ҷадвали дарсҳои фарзанд" number="01">
        <p className="text-[13px] text-[hsl(var(--sm-text-muted))]">
          Ҷадвали ҳафтаинаи дарсҳои фарзанди шумо. Шумо метавонед бубинед, ки фарзанд кадом
          вақт дар донишгоҳ аст ва кадом дарс дорад.
        </p>
      </SmartCard>
      <SchedulePage />
    </div>
  );
}
