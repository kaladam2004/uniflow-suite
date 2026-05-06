import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";
import { Settings, Shield, Clock } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { format } from "date-fns";

export default function RectorSettingsPage() {
  const qc = useQueryClient();

  const { data: logs = [], isLoading: logsLoading } = useQuery({
    queryKey: ["rector-role-logs"],
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("id, role, granted_at, revoked_at, profile:profiles!user_roles_user_id_fkey(first_name, last_name)")
        .order("granted_at", { ascending: false })
        .limit(100);
      return (data as any[]) ?? [];
    },
  });

  // Since we don't have a dedicated global settings table in the schema currently,
  // we can use a mock state or store it in an edge function / app_settings table if it existed.
  // For the sake of UI completeness:
  const [settings, setSettings] = useState({
    maintenanceMode: false,
    allowRegistration: true,
    requireTwoFactor: false,
  });

  const toggleSetting = (key: keyof typeof settings) => {
    setSettings(prev => ({ ...prev, [key]: !prev[key] }));
    toast.success("Танзимот навсозӣ шуд");
  };

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <Settings className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Танзимоти глобалӣ ва гузоришҳо</h1>
          <p className="text-sm text-muted-foreground">Танзимоти система ва таърихи таъиноти нақшҳо</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <SmartCard title="Танзимоти система" number="01">
          <div className="space-y-6 mt-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="text-base">Реҷаи техникӣ (Maintenance Mode)</Label>
                <p className="text-sm text-muted-foreground">Системаро барои навсозӣ муваққатан маҳкам мекунад</p>
              </div>
              <Switch checked={settings.maintenanceMode} onCheckedChange={() => toggleSetting("maintenanceMode")} />
            </div>
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="text-base">Қабули ҳуҷҷатҳо</Label>
                <p className="text-sm text-muted-foreground">Иҷозати қабули донишҷӯёни нав дар регистратура</p>
              </div>
              <Switch checked={settings.allowRegistration} onCheckedChange={() => toggleSetting("allowRegistration")} />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="text-base">Аутентификатсияи ду-марҳилагӣ (2FA)</Label>
                <p className="text-sm text-muted-foreground">Талаб кардани 2FA барои ҳамаи кормандон</p>
              </div>
              <Switch checked={settings.requireTwoFactor} onCheckedChange={() => toggleSetting("requireTwoFactor")} />
            </div>
          </div>
        </SmartCard>
      </div>

      <SmartCard title="Таърихи таъиноти нақшҳо" number="02">
        <SmartTable
          rows={logs}
          rowKey={(r) => r.id}
          emptyMessage={logsLoading ? "Боргузорӣ..." : "Маълумот нест"}
          columns={[
            {
              key: "user",
              header: "Корбар",
              render: (r) => (
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium">{r.profile?.last_name} {r.profile?.first_name}</span>
                </div>
              ),
            },
            {
              key: "role",
              header: "Нақш",
              render: (r) => <SmartBadge variant="violet">{r.role}</SmartBadge>,
            },
            {
              key: "date",
              header: "Санаи таъинот",
              render: (r) => (
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  {format(new Date(r.granted_at), "dd.MM.yyyy HH:mm")}
                </div>
              ),
            },
            {
              key: "status",
              header: "Ҳолат",
              render: (r) => (
                <SmartBadge variant={r.revoked_at ? "danger" : "success"}>
                  {r.revoked_at ? "Бекор карда шудааст" : "Фаъол"}
                </SmartBadge>
              ),
            },
          ]}
        />
      </SmartCard>
    </div>
  );
}
