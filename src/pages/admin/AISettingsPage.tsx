import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import {
  Brain, Zap, Save, Loader2, Cpu,
  Settings2, Info, ShieldCheck, Activity, Globe,
  RefreshCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";

const AI_CONFIG_GROUPS = [
  {
    id: "core",
    title: "Моделҳои Асосӣ",
    icon: Cpu,
    accent: "hsl(258 90% 66%)",
    accentBg: "hsl(258 90% 66% / 0.1)",
    keys: [
      { key: "ai_model",    label: "AI Модел (Global)",  type: "select", options: ["claude-sonnet-4-6", "claude-opus-4-8", "gpt-4o", "gpt-4-turbo"], desc: "Модели асосии забонӣ барои тамоми система" },
      { key: "ai_provider", label: "Провайдери AI",       type: "select", options: ["Anthropic", "OpenAI", "Local-Llama"],                           desc: "Ширкати таъминкунандаи хизматрасонии AI"  },
    ],
  },
  {
    id: "features",
    title: "Модулҳои Интеллектуалӣ",
    icon: Zap,
    accent: "hsl(160 84% 39%)",
    accentBg: "hsl(160 84% 39% / 0.1)",
    keys: [
      { key: "ai_schedule_enabled",  label: "AI Ҷадвалсоз",          type: "switch", desc: "Генерацияи автоматии ҷадвали дарсҳо бо ёрии AI"                     },
      { key: "ai_knowledge_enabled", label: "AI Дастёр (Assistant)",  type: "switch", desc: "Чат-боти дастёр барои донишҷӯён ва устодон"                          },
      { key: "ai_risk_enabled",      label: "Таҳлили Хатар (EWS)",    type: "switch", desc: "Муайян кардани донишҷӯёни дар хатари хориҷшавӣ буда"                 },
    ],
  },
  {
    id: "thresholds",
    title: "Параметрҳои Техникӣ",
    icon: Settings2,
    accent: "hsl(38 92% 32%)",
    accentBg: "hsl(38 92% 50% / 0.1)",
    keys: [
      { key: "ai_risk_threshold", label: "Остонаи Хатар (0-1)",  type: "text", placeholder: "0.7", desc: "Сатҳи ҳассосияти таҳлили хатар" },
      { key: "ai_token_limit",    label: "Лимити Токенҳо",        type: "text", placeholder: "4000", desc: "Миқдори ҳадди аксари токенҳо барои як дархост" },
    ],
  },
];

export default function AISettingsPage() {
  const { user } = useAuth();
  const [values, setValues] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const allKeys = AI_CONFIG_GROUPS.flatMap(g => g.keys.map(k => k.key));
      const { data, error } = await supabase.from("system_settings").select("key, value").in("key", allKeys);
      if (error) { toast.error("Хато ҳангоми боргирии танзимот"); }
      else {
        const map: Record<string, any> = {};
        data?.forEach(row => { map[row.key] = row.value; });
        setValues(map);
      }
      setLoading(false);
    })();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    let successCount = 0;
    try {
      for (const key of Object.keys(values)) {
        const { error } = await supabase.from("system_settings").upsert(
          { key, value: values[key], updated_by: user?.id, updated_at: new Date().toISOString() },
          { onConflict: "key" },
        );
        if (!error) successCount++;
      }
      if (successCount > 0) toast.success(`Танзимот сабт шуд (${successCount} сабт)`);
      else toast.error("Ҳеҷ як танзимот сабт нашуд. Дастрасиро тафтиш кунед.");
    } catch (e: any) { toast.error("Хатогии техникӣ: " + e.message); }
    setSaving(false);
  };

  const activeModulesCount = AI_CONFIG_GROUPS.find(g => g.id === "features")?.keys.filter(k => values[k.key] === true).length ?? 0;

  const STATUS_ITEMS = [
    { label: "Модели Асосӣ",     value: values["ai_model"] || "Муайян нашуд", icon: Brain,       col: "hsl(258 90% 66%)", bg: "hsl(258 90% 66% / 0.1)"  },
    { label: "Провайдер",          value: values["ai_provider"] || "Anthropic",  icon: Globe,       col: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.1)"  },
    { label: "Модулҳои Фаъол",    value: `${activeModulesCount} аз 3`,           icon: Zap,         col: "hsl(160 84% 39%)", bg: "hsl(160 84% 39% / 0.1)"  },
    { label: "Ҳолати Система",    value: "Оптималӣ",                             icon: Activity,    col: "hsl(142 71% 34%)", bg: "hsl(142 71% 45% / 0.1)"  },
  ];

  return (
    <TooltipProvider>
      <div className="w-full space-y-5">

        {/* Сарлавҳа */}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4">
            <div className="relative">
              <div className="h-12 w-12 rounded-2xl flex items-center justify-center"
                style={{ background: "hsl(258 90% 66% / 0.12)" }}>
                <Brain className="h-6 w-6" style={{ color: "hsl(258 90% 66%)" }} />
              </div>
              <span className="absolute -top-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2"
                style={{ background: "hsl(160 84% 39%)", borderColor: "hsl(var(--background))" }} />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest mb-0.5"
                style={{ color: "hsl(var(--muted-foreground))" }}>Маъмурият</p>
              <h1 className="text-[22px] font-bold tracking-tight"
                style={{ color: "hsl(var(--foreground))" }}>Танзими Зеҳни Сунъӣ</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" className="h-9 rounded-xl gap-1.5 text-[12.5px]"
              onClick={() => window.location.reload()}>
              <RefreshCcw className="h-3.5 w-3.5" />Навсозӣ
            </Button>
            <Button onClick={handleSave} disabled={saving || loading}
              className="h-9 rounded-xl gap-1.5 text-[12.5px]">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {saving ? "Сабт шуда..." : "Сабт кун"}
            </Button>
          </div>
        </div>

        {/* Вазъи система */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {STATUS_ITEMS.map((s, i) => (
            <div key={i} className="px-4 py-3 rounded-2xl flex items-center gap-3"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: s.bg }}>
                <s.icon className="h-4 w-4" style={{ color: s.col }} />
              </div>
              <div className="min-w-0">
                <p className="text-[12px] font-semibold truncate leading-tight" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
                <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Гурӯҳҳои танзим */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {AI_CONFIG_GROUPS.map(group => (
            <div key={group.id} className="rounded-2xl overflow-hidden"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              {/* Сарлавҳаи гурӯҳ */}
              <div className="flex items-center gap-3 px-5 py-3.5"
                style={{ borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--muted)/0.3)" }}>
                <div className="h-7 w-7 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: group.accentBg }}>
                  <group.icon className="h-3.5 w-3.5" style={{ color: group.accent }} />
                </div>
                <h3 className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{group.title}</h3>
              </div>

              {/* Калидҳои танзим */}
              <div>
                {group.keys.map((k, ki) => (
                  <div key={k.key}
                    className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-[hsl(var(--accent)/0.35)]"
                    style={{ borderBottom: ki < group.keys.length - 1 ? "1px solid hsl(var(--border)/0.5)" : undefined }}>
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Label className="text-[13px] font-medium leading-none cursor-default"
                          style={{ color: "hsl(var(--foreground))" }}>{k.label}</Label>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div className="cursor-help" style={{ color: "hsl(var(--muted-foreground)/0.5)" }}>
                              <Info className="h-3.5 w-3.5" />
                            </div>
                          </TooltipTrigger>
                          <TooltipContent className="rounded-xl max-w-[200px]">
                            <p className="text-[11px] leading-relaxed">{k.desc}</p>
                          </TooltipContent>
                        </Tooltip>
                      </div>
                      <p className="text-[11.5px] leading-tight" style={{ color: "hsl(var(--muted-foreground))" }}>{k.desc}</p>
                    </div>

                    <div className="flex-shrink-0">
                      {loading ? (
                        <Skeleton className={k.type === "switch" ? "h-6 w-11 rounded-full" : "h-9 w-28 rounded-lg"} />
                      ) : k.type === "switch" ? (
                        <div className="flex items-center gap-2.5">
                          <span className="text-[11px] font-semibold" style={{
                            color: values[k.key] ? "hsl(160 84% 39%)" : "hsl(var(--muted-foreground))",
                          }}>
                            {values[k.key] ? "Фаъол" : "Хомӯш"}
                          </span>
                          <Switch
                            checked={!!values[k.key]}
                            onCheckedChange={v => setValues(prev => ({ ...prev, [k.key]: v }))}
                          />
                        </div>
                      ) : k.type === "text" ? (
                        <Input
                          className="h-9 w-28 text-[12.5px] text-center rounded-xl tabular-nums"
                          placeholder={(k as any).placeholder}
                          value={values[k.key] ?? ""}
                          onChange={e => setValues(prev => ({ ...prev, [k.key]: e.target.value }))}
                        />
                      ) : (
                        <Select
                          value={values[k.key] ?? (k as any).options?.[0] ?? ""}
                          onValueChange={v => setValues(prev => ({ ...prev, [k.key]: v }))}
                        >
                          <SelectTrigger className="w-[180px] h-9 rounded-xl text-[12px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {(k as any).options?.map((o: string) => (
                              <SelectItem key={o} value={o} className="text-[12px]">{o}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Маълумоти иловагӣ */}
        <div className="flex items-start gap-3 px-4 py-3.5 rounded-2xl"
          style={{ background: "hsl(258 90% 66% / 0.06)", border: "1px solid hsl(258 90% 66% / 0.2)" }}>
          <ShieldCheck className="h-4 w-4 mt-0.5 flex-shrink-0" style={{ color: "hsl(258 90% 66%)" }} />
          <p className="text-[12px] leading-relaxed" style={{ color: "hsl(var(--foreground))" }}>
            Танзимоти AI дар ҷадвали <strong>system_settings</strong> нигоҳ дошта мешавад ва фавран пас аз сабт ба тамоми модулҳо татбиқ мегардад. API-калидҳо дар муҳити амни Edge Functions нигоҳ дошта мешаванд.
          </p>
        </div>

      </div>
    </TooltipProvider>
  );
}
