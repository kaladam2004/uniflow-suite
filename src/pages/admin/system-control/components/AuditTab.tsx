import { useEffect, useState } from "react";
import { fetchSettingsAuditLog } from "../lib/api";
import { SectionCard, Loading, Empty, fmtDate } from "./shared";

export function AuditTab() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [logs, setLogs] = useState<any[] | null>(null);

  useEffect(() => { fetchSettingsAuditLog(100).then(setLogs).catch(() => setLogs([])); }, []);

  return (
    <div className="p-6 w-full space-y-5">
      <SectionCard title="Таърихи тағйироти танзимот" subtitle="audit_logs, entity_type='system_settings' — ҳар тағйирот воқеан сабт мешавад">
        {logs === null ? <Loading /> : logs.length === 0 ? <Empty text="Ҳанӯз тағйирот нест" /> : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-1.5 max-h-[600px] overflow-y-auto">
            {logs.map(l => (
              <div key={l.id} className="rounded-lg px-3 py-2" style={{ background: "hsl(var(--muted))" }}>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-mono font-semibold" style={{ color: "hsl(var(--foreground))" }}>{l.entity_id ?? l.action}</span>
                  <span className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>{l.action}</span>
                  <span className="text-xs ml-auto" style={{ color: "hsl(var(--muted-foreground))" }}>{fmtDate(l.created_at)}</span>
                </div>
                <div className="flex items-center gap-2 text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
                  <span>{l.actor_email ?? "номаълум"}</span>
                  {l.new_values && <span className="font-mono truncate">{JSON.stringify(l.new_values)}</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
