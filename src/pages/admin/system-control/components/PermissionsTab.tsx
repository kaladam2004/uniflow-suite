import { useEffect, useState } from "react";
import { ACCESS_MATRIX, ROLE_LABEL_TG } from "@/lib/access/accessMatrix";
import { fetchRolePermissionsSummary } from "../lib/api";
import { findLink } from "../registry/links";
import { SectionCard, QuickLinkCard, Badge, Loading } from "./shared";

export function PermissionsTab() {
  const [counts, setCounts] = useState<{ role: string; grantedCount: number }[] | null>(null);

  useEffect(() => { fetchRolePermissionsSummary().then(setCounts).catch(() => setCounts([])); }, []);

  const roles = Object.keys(ACCESS_MATRIX) as (keyof typeof ACCESS_MATRIX)[];

  return (
    <div className="p-6 w-full space-y-5">
      <SectionCard title="Матритсаи иҷозатҳо" actions={<Badge color="hsl(38 92% 50%)">сатҳи UI, бо роутҳо пайваст нашудааст</Badge>}>
        <p className="text-xs mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>
          role_permissions ҳоло ҳуҷҷатест барои назорат — идораи воқеии дастрасӣ дар БД тавассути RLS анҷом мешавад, на ин ҷадвал.
          Инҷо шумораи иҷозатҳои фаъол аз рӯи нақш (аз ҷадвали воқеӣ) нишон дода мешавад.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          <QuickLinkCard link={findLink("roles")!} />
        </div>
      </SectionCard>

      <SectionCard title="Иҷозатҳои фаъол (role_permissions)">
        {counts === null ? <Loading /> : counts.length === 0 ? (
          <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот нест</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-2">
            {counts.map(c => (
              <div key={c.role} className="rounded-lg px-3 py-2" style={{ background: "hsl(var(--muted))" }}>
                <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>{c.role}</p>
                <p className="text-sm font-semibold font-mono" style={{ color: "hsl(var(--foreground))" }}>{c.grantedCount}</p>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard title="Доираи дастрасии маълумот аз рӯи нақш" subtitle="Аз accessMatrix.ts — санади асосии сарҳади дастрасӣ (RLS ҳамеша ҳакимият дорад)">
        <div className="overflow-x-auto">
          <table className="w-full" style={{ fontSize: 11 }}>
            <thead>
              <tr style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                <th className="text-left px-2 py-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>Нақш</th>
                <th className="text-left px-2 py-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>Танзимоти система</th>
                <th className="text-left px-2 py-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>Аудит</th>
                <th className="text-left px-2 py-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>Молия</th>
                <th className="text-left px-2 py-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>Корбарон</th>
              </tr>
            </thead>
            <tbody>
              {roles.map(r => {
                const a = ACCESS_MATRIX[r];
                return (
                  <tr key={r} style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                    <td className="px-2 py-1.5 font-medium" style={{ color: "hsl(var(--foreground))" }}>{ROLE_LABEL_TG[r] ?? r}</td>
                    <td className="px-2 py-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>{a.systemSettings}</td>
                    <td className="px-2 py-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>{a.audit}</td>
                    <td className="px-2 py-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>{a.finance}</td>
                    <td className="px-2 py-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>{a.users}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
