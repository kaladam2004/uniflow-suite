import { findLink } from "../registry/links";
import { SectionCard, QuickLinkCard } from "./shared";

export function AITab() {
  return (
    <div className="p-6 w-full space-y-5">
      <SectionCard title="Идораи AI" subtitle="Провайдерҳо, моделҳо, prompt-ҳо, иҷозатҳо, аналитика ва Test Console — ҳама дар Маркази амалиёти AI">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          <QuickLinkCard link={findLink("ai-ops")!} />
        </div>
      </SectionCard>
    </div>
  );
}
