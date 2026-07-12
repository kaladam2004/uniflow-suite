import { findLink } from "../registry/links";
import { SectionCard, QuickLinkCard } from "./shared";

export function DataExchangeTab() {
  return (
    <div className="p-6 w-full space-y-5">
      <SectionCard title="Содирот, воридот ва нусхаи эҳтиётӣ" subtitle="Маркази пурраи мубодилаи маълумот — ~95 маҷмӯа, содироти дастӣ, ҷадвалбандӣ ва нусхаи эҳтиётии пурраи система">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          <QuickLinkCard link={findLink("data-exchange")!} />
        </div>
      </SectionCard>
      <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
        Ин намуди «Нусхабардорӣ»-и қаблӣ (санҷиши намунавӣ) бо ин марказ иваз карда шуд — акнун ҳамаи 95 маҷмӯаи маълумот воқеан ба ZIP/SQLite содир мешаванд.
      </p>
    </div>
  );
}
