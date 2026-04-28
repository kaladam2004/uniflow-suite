import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { SmartCard, SmartStatCard } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Sparkles, Brain, Calendar, TrendingUp, Save, Loader2 } from "lucide-react";
import { toast } from "sonner";

const AI_KEYS = [
  { key: "ai_model",               label: "AI Модел",                     type: "select",  options: ["claude-sonnet-4-6", "claude-haiku-4-5-20251001", "claude-opus-4-7"] },
  { key: "ai_schedule_enabled",    label: "AI Ҷадвалсоз фаъол",          type: "switch"  },
  { key: "ai_knowledge_enabled",   label: "AI Дастёр (Knowledge AI) фаъол", type: "switch" },
  { key: "ai_risk_enabled",        label: "AI Таҳлили хатар фаъол",       type: "switch"  },
  { key: "ai_risk_threshold",      label: "Остонаи хатар (0–1)",          type: "text",    placeholder: "0.7"  },
  { key: "ai_schedule_max_hours",  label: "Ҳадди дарсҳо дар рӯз",        type: "text",    placeholder: "6"    },
];

export default function AISettingsPage() {
  const { user } = useAuth();
  const [values, setValues] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const keys = AI_KEYS.map((k) => k.key);
      const { data } = await supabase
        .from("system_settings")
        .select("key, value")
        .in("key", keys);
      const map: Record<string, any> = {};
      for (const row of (data ?? []) as any[]) {
        map[row.key] = row.value;
      }
      setValues(map);
      setLoading(false);
    })();
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      for (const [key, value] of Object.entries(values)) {
        await supabase
          .from("system_settings")
          .upsert({ key, value, updated_by: user?.id, updated_at: new Date().toISOString() }, { onConflict: "key" });
      }
      toast.success("Танзимот сабт шуд");
    } catch { toast.error("Хато ҳангоми сабт"); }
    setSaving(false);
  };

  const enabledModules = AI_KEYS.filter(
    (k) => k.type === "switch" && values[k.key] === true
  ).length;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Sparkles className="h-6 w-6 text-violet-500" />
          <div>
            <h2 className="text-xl font-bold">Танзими AI</h2>
            <p className="text-sm text-muted-foreground">Идоракунии модулҳои зеҳни сунъӣ</p>
          </div>
        </div>
        <Button onClick={save} disabled={saving || loading}>
          {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
          Сабт кардан
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SmartStatCard label="Модулҳои ҳамааш"  value={3}               icon={Brain}    tone="violet" />
        <SmartStatCard label="Фаъол"             value={enabledModules}  icon={Sparkles} tone="green"  />
        <SmartStatCard label="AI Ҷадвалсоз"     value={values["ai_schedule_enabled"] ? "Фаъол" : "Ғайрифаъол"}  icon={Calendar}   tone="blue"  />
        <SmartStatCard label="AI Хатар"          value={values["ai_risk_enabled"] ? "Фаъол" : "Ғайрифаъол"} icon={TrendingUp} tone="amber" />
      </div>

      {loading ? (
        <SmartCard title="Боргузорӣ..." number="01">
          <div className="py-10 text-center text-sm text-muted-foreground">Боргузорӣ...</div>
        </SmartCard>
      ) : (
        <SmartCard title="Танзимоти AI" number="01">
          <div className="space-y-6 max-w-lg">
            {AI_KEYS.map((k) => (
              <div key={k.key} className="flex items-center justify-between gap-4">
                <Label className="min-w-[220px] text-sm">{k.label}</Label>
                {k.type === "switch" && (
                  <Switch
                    checked={!!values[k.key]}
                    onCheckedChange={(v) => setValues((prev) => ({ ...prev, [k.key]: v }))}
                  />
                )}
                {k.type === "text" && (
                  <Input
                    className="max-w-[160px]"
                    placeholder={k.placeholder}
                    value={values[k.key] ?? ""}
                    onChange={(e) => setValues((prev) => ({ ...prev, [k.key]: e.target.value }))}
                  />
                )}
                {k.type === "select" && (
                  <Select
                    value={values[k.key] ?? k.options?.[0] ?? ""}
                    onValueChange={(v) => setValues((prev) => ({ ...prev, [k.key]: v }))}
                  >
                    <SelectTrigger className="max-w-[240px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {k.options?.map((o) => (
                        <SelectItem key={o} value={o}>{o}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            ))}
          </div>
        </SmartCard>
      )}
    </div>
  );
}
