import { Mail, MessageSquare, Bell, CreditCard, KeyRound } from "lucide-react";
import { findLink } from "../registry/links";
import { SectionCard, QuickLinkCard, Badge } from "./shared";

const NOT_CONNECTED = [
  { key: "sms", label: "SMS-провайдер", icon: MessageSquare },
  { key: "email", label: "Провайдери почта (SMTP)", icon: Mail },
  { key: "push", label: "Огоҳиномаҳои push", icon: Bell },
  { key: "payment", label: "Дарвозаи пардохт", icon: CreditCard },
  { key: "sso", label: "SSO / OAuth", icon: KeyRound },
];

export function NotificationsTab() {
  return (
    <div className="p-6 w-full space-y-5">
      <SectionCard title="Огоҳиномаҳои дохили система" subtitle="Механизми воқеан коркунанда">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          <QuickLinkCard link={findLink("announcements")!} />
        </div>
      </SectionCard>

      <SectionCard title="Интегратсияҳо" subtitle="Ҳолати воқеӣ — ягон провайдери берунӣ ба система пайваст нашудааст">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {NOT_CONNECTED.map(i => (
            <div key={i.key} className="flex items-center gap-3 px-3 py-2.5 rounded-lg" style={{ background: "hsl(var(--muted))" }}>
              <i.icon size={14} style={{ color: "hsl(var(--muted-foreground))" }} />
              <span className="text-sm flex-1" style={{ color: "hsl(var(--foreground))" }}>{i.label}</span>
              <Badge color="hsl(var(--muted-foreground))">пайваст нашудааст</Badge>
            </div>
          ))}
        </div>
        <p className="text-xs mt-3" style={{ color: "hsl(var(--muted-foreground))" }}>
          Дар коди система ягон SMTP/SMS/push/пардохт/SSO client вуҷуд надорад — ин рӯйхат ҳолати ростро нишон медиҳад, на placeholder-и қалбакӣ.
        </p>
      </SectionCard>
    </div>
  );
}
