import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { EightBlockGrid } from "@/components/dashboard/EightBlockGrid";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Sparkles, Brain, Calendar, TrendingUp, Save, Loader2, Zap, ShieldAlert, Cpu } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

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
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="space-y-1">
          <h1 className="smart-page-h1 text-slate-800">Танзими Зеҳни Сунъӣ (AI)</h1>
          <p className="smart-page-subtitle">Идоракунии глобалии моделҳо ва алгоритмҳои AI дар система</p>
        </div>
        <Button 
          onClick={save} 
          disabled={saving || loading}
          className="premium-btn-primary rounded-xl px-6 h-11"
        >
          {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
          Сабти Танзимот
        </Button>
      </div>

      <EightBlockGrid>
        <PremiumCard title="Ҳамаи Модулҳо" icon={Cpu} iconColor="text-violet-500">
           <div className="text-3xl font-black">3</div>
        </PremiumCard>
        <PremiumCard title="Модулҳои Фаъол" icon={Zap} iconColor="text-emerald-500">
           <div className="text-3xl font-black">{loading ? <Skeleton className="h-9 w-12" /> : enabledModules}</div>
        </PremiumCard>
        <PremiumCard title="AI Ҷадвалсоз" icon={Calendar} iconColor="text-blue-500">
           <div className="text-sm font-bold flex items-center gap-2">
              <div className={cn("h-2 w-2 rounded-full", values["ai_schedule_enabled"] ? "bg-emerald-500 animate-pulse" : "bg-slate-300")} />
              {values["ai_schedule_enabled"] ? "ФАЪОЛ" : "ҒАЙРИФАЪОЛ"}
           </div>
        </PremiumCard>
        <PremiumCard title="Таҳлили Хатар" icon={ShieldAlert} iconColor="text-rose-500">
           <div className="text-sm font-bold flex items-center gap-2">
              <div className={cn("h-2 w-2 rounded-full", values["ai_risk_enabled"] ? "bg-emerald-500 animate-pulse" : "bg-slate-300")} />
              {values["ai_risk_enabled"] ? "ФАЪОЛ" : "ҒАЙРИФАЪОЛ"}
           </div>
        </PremiumCard>
      </EightBlockGrid>

      <div className="grid grid-cols-1 lg:grid-cols-1 gap-6 max-w-3xl">
        <PremiumCard 
          title="Конфигуратсияи Модулҳо" 
          description="Танзими параметрҳои моделҳои забонӣ ва остонаҳои таҳлилӣ"
          icon={Brain}
          className="p-8"
        >
          {loading ? (
            <div className="space-y-6">
               {Array.from({ length: 4 }).map((_, i) => (
                 <div key={i} className="flex justify-between items-center">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-8 w-24" />
                 </div>
               ))}
            </div>
          ) : (
            <div className="space-y-8">
              {AI_KEYS.map((k) => (
                <div key={k.key} className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-xl bg-slate-50/50 border border-slate-100 hover:bg-slate-50 transition-colors group">
                  <div className="space-y-1">
                    <Label className="text-[13px] font-bold text-slate-700">{k.label}</Label>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-black opacity-60">
                       {k.key.replace(/_/g, ' ')}
                    </p>
                  </div>
                  
                  <div className="flex justify-end">
                    {k.type === "switch" && (
                      <Switch
                        checked={!!values[k.key]}
                        onCheckedChange={(v) => setValues((prev) => ({ ...prev, [k.key]: v }))}
                        className="data-[state=checked]:bg-emerald-500"
                      />
                    )}
                    {k.type === "text" && (
                      <Input
                        className="max-w-[160px] h-9 bg-white font-bold text-slate-700 focus:ring-primary/20"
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
                        <SelectTrigger className="w-[260px] h-9 bg-white font-bold text-slate-700 focus:ring-primary/20">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl">
                          {k.options?.map((o) => (
                            <SelectItem key={o} value={o} className="text-xs font-bold text-slate-600 focus:bg-primary/5 focus:text-primary">
                               {o}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </PremiumCard>
      </div>
    </div>
  );
}
