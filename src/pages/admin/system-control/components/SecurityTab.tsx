import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { fetchSettings, upsertSetting, logSettingsAudit, fetchSecuritySnapshot, type SecuritySnapshot } from "../lib/api";
import { findLink } from "../registry/links";
import { SectionCard, Loading, ToggleRow, QuickLinkCard, StatCard, Badge } from "./shared";

export function SecurityTab() {
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(true);
  const [maintenance, setMaintenance] = useState(false);
  const [snapshot, setSnapshot] = useState<SecuritySnapshot | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [settings, snap] = await Promise.all([
        fetchSettings(["maintenance_mode"]),
        fetchSecuritySnapshot().catch(() => null),
      ]);
      const mm = settings.maintenance_mode?.value as { enabled?: boolean } | undefined;
      setMaintenance(!!mm?.enabled);
      setSnapshot(snap);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const toggleMaintenance = async (v: boolean) => {
    setMaintenance(v);
    try {
      await upsertSetting("maintenance_mode", { enabled: v }, "Ҳангоми фаъол — дастрасӣ танҳо барои Супер-админ (татбиқ дар ProtectedRoute)");
      await logSettingsAudit("setting_updated", "maintenance_mode", { enabled: v });
      queryClient.invalidateQueries({ queryKey: ["maintenance-mode"] });
      toast.success(v ? "Ҳолати таъмир фаъол шуд — ҳамаи корбарони ғайри-Супер-админ маҳдуд мешаванд" : "Ҳолати таъмир хомӯш шуд");
    } catch (err) {
      toast.error(`Хато: ${err instanceof Error ? err.message : "Номаълум"}`);
      setMaintenance(!v);
    }
  };

  if (loading) return <Loading />;

  return (
    <div className="p-6 w-full space-y-5">
      <SectionCard title="Ҳолати таъмир" subtitle="Воқеан татбиқ мешавад дар ProtectedRoute — маҳдуд мекунад ҳамаи роҳҳоро ба ғайр аз Супер-админ">
        <ToggleRow
          label="Системаро дар ҳолати таъмир гузоштан"
          desc="Ҳамаи корбарони ғайри-Супер-админ экрани «Система дар ҳолати таъмир аст»-ро мебинанд"
          checked={maintenance} onChange={toggleMaintenance} dangerous
          enforcedBadge={{ text: "воқеан фаъол", color: "hsl(160 84% 39%)" }}
        />
      </SectionCard>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Рӯйдодҳои амниятии ҳалнашуда" value={String(snapshot?.recentEvents ?? 0)} color={snapshot && snapshot.recentEvents > 0 ? "hsl(347 89% 61%)" : undefined} />
        <StatCard label="Воридшавии ноком (24 соат)" value={String(snapshot?.failedLogins24h ?? 0)} color={snapshot && snapshot.failedLogins24h > 0 ? "hsl(38 92% 50%)" : undefined} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <SectionCard title="Мониторинги пурра">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <QuickLinkCard link={findLink("security")!} />
          </div>
        </SectionCard>

        <SectionCard title="Иҷозатҳо аз рӯи нақш" actions={<Badge color="hsl(38 92% 50%)">сатҳи UI, бо роутҳо пайваст нашудааст</Badge>}>
          <p className="text-xs mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>
            Матритсаи иҷозатҳо (role_permissions) ҳоло танҳо ҳамчун ҳуҷҷат кор мекунад — ягон route guard ё RLS онро ҳанӯз намесанҷад.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <QuickLinkCard link={findLink("roles")!} />
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
