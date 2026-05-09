import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { SmartBadge } from "@/components/smart";
import { 
  Sparkles, Brain, Calendar, TrendingUp, 
  Save, Loader2, Zap, ShieldAlert, Cpu,
  Bot, Settings2, BarChart3, Fingerprint,
  Info, ShieldCheck, Activity, Globe,
  MessageSquare, Wand2, RefreshCcw
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";

const AI_CONFIG_GROUPS = [
  {
    id: "core",
    title: "Моделҳои Асосӣ",
    icon: Cpu,
    keys: [
      { key: "ai_model", label: "AI Модел (Global)", type: "select", options: ["claude-3-5-sonnet", "claude-3-opus", "gpt-4o", "gpt-4-turbo"], desc: "Модели асосии забонӣ барои тамоми система" },
      { key: "ai_provider", label: "Провайдери AI", type: "select", options: ["Anthropic", "OpenAI", "Local-Llama"], desc: "Ширкати таъминкунандаи хизматрасонии AI" },
    ]
  },
  {
    id: "features",
    title: "Модулҳои Интеллектуалӣ",
    icon: Zap,
    keys: [
      { key: "ai_schedule_enabled", label: "AI Ҷадвалсоз", type: "switch", desc: "Генерацияи автоматии ҷадвали дарсҳо бо ёрии AI" },
      { key: "ai_knowledge_enabled", label: "AI Дастёр (Assistant)", type: "switch", desc: "Чат-боти дастёр барои донишҷӯён ва устодон" },
      { key: "ai_risk_enabled", label: "Таҳлили Хатар (Early Warning)", type: "switch", desc: "Муайян кардани донишҷӯёни дар хатари хориҷшавӣ буда" },
    ]
  },
  {
    id: "thresholds",
    title: "Параметрҳои Техникӣ",
    icon: Settings2,
    keys: [
      { key: "ai_risk_threshold", label: "Остонаи Хатар (0-1)", type: "text", placeholder: "0.7", desc: "Сатҳи ҳассосияти таҳлили хатар (0.1 - ҳассос, 0.9 - ором)" },
      { key: "ai_token_limit", label: "Лимити Токенҳо", type: "text", placeholder: "4000", desc: "Миқдори ҳадди аксари токенҳо барои як дархост" },
    ]
  }
];

export default function AISettingsPage() {
  const { user } = useAuth();
  const [values, setValues] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const allKeys = AI_CONFIG_GROUPS.flatMap(g => g.keys.map(k => k.key));
      const { data, error } = await supabase
        .from("system_settings")
        .select("key, value")
        .in("key", allKeys);
      
      if (error) {
        toast.error("Хато ҳангоми боргирии танзимот");
      } else {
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
      const keys = Object.keys(values);
      for (const key of keys) {
        const val = values[key];
        const { error } = await supabase
          .from("system_settings")
          .upsert({ 
            key, 
            value: val, 
            updated_by: user?.id, 
            updated_at: new Date().toISOString() 
          }, { onConflict: "key" });
        
        if (!error) successCount++;
      }

      if (successCount > 0) {
        toast.success(`Танзимот бомуваффақият сабт шуд (${successCount} сабт)`);
      } else {
        toast.error("Ҳеҷ як танзимот сабт нашуд. Лутфан дастрасиро тафтиш кунед.");
      }
    } catch (e: any) {
      toast.error("Хатогии техникӣ: " + e.message);
    }
    setSaving(false);
  };

  const activeModulesCount = AI_CONFIG_GROUPS.find(g => g.id === "features")?.keys.filter(k => values[k.key] === true).length || 0;

  return (
    <TooltipProvider>
      <div className="premium-page animate-in fade-in duration-500">
        <div className="max-w-[1440px] mx-auto space-y-10 px-6">

          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
               <div className="relative">
                  <div className="w-14 h-14 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-xl shadow-indigo-500/20 ring-4 ring-indigo-50">
                     <Brain className="h-7 w-7 animate-pulse" />
                  </div>
                  <div className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 rounded-full border-2 border-white shadow-sm" />
               </div>
               <div>
                  <h1 className="text-2xl font-black tracking-tight text-slate-900 leading-none">Танзими Зеҳни Сунъӣ</h1>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-2 flex items-center gap-2">
                     <ShieldCheck className="h-3.5 w-3.5 text-indigo-500" /> Advanced Neural Configuration Center
                  </p>
               </div>
            </div>

            <div className="flex items-center gap-3">
               <Button 
                  variant="outline" 
                  className="h-11 px-6 rounded-xl font-black text-[10px] uppercase tracking-widest gap-2 bg-white border-slate-100 shadow-sm"
                  onClick={() => window.location.reload()}
               >
                  <RefreshCcw className="h-4 w-4" /> Навсозӣ
               </Button>
               <Button 
                  onClick={handleSave} 
                  disabled={saving || loading}
                  className="h-11 px-8 rounded-xl bg-slate-900 text-white font-black text-[10px] uppercase tracking-widest gap-2 shadow-xl shadow-slate-900/20 hover:shadow-slate-900/30 transition-all"
               >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Сабти Танзимот
               </Button>
            </div>
          </div>

          {/* Status Dashboard */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
             {[
               { label: "Модели Асосӣ", value: values["ai_model"] || "Not Set", icon: Bot, tone: "indigo" },
               { label: "Провайдер", value: values["ai_provider"] || "Anthropic", icon: Globe, tone: "blue" },
               { label: "Модулҳои Фаъол", value: `${activeModulesCount} аз 3`, icon: Zap, tone: "emerald" },
               { label: "Ҳолати Система", value: "Оптималӣ", icon: Activity, tone: "violet" },
             ].map((s, i) => (
               <div key={i} className="p-6 rounded-[2rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 flex items-center gap-5 group cursor-default">
                  <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-lg transform group-hover:scale-110 transition-all", 
                    s.tone === "indigo" ? "bg-indigo-500 shadow-indigo-500/20" : 
                    s.tone === "blue" ? "bg-blue-500 shadow-blue-500/20" : 
                    s.tone === "emerald" ? "bg-emerald-500 shadow-emerald-500/20" : "bg-violet-500 shadow-violet-500/20")}>
                     <s.icon className="h-6 w-6" />
                  </div>
                  <div>
                     <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none">{s.label}</p>
                     <p className="text-sm font-black text-slate-800 mt-1.5">{s.value}</p>
                  </div>
               </div>
             ))}
          </div>

          {/* Configuration Sections */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
             {AI_CONFIG_GROUPS.map((group) => (
                <div key={group.id} className="space-y-4">
                   <div className="flex items-center gap-3 px-2">
                      <group.icon className="h-4 w-4 text-slate-400" />
                      <h2 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em]">{group.title}</h2>
                   </div>

                   <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-2xl shadow-slate-200/20 overflow-hidden">
                      <div className="divide-y divide-slate-50">
                         {group.keys.map((k) => (
                            <div key={k.key} className="p-8 hover:bg-slate-50/50 transition-all group">
                               <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                                  <div className="space-y-1.5 flex-1">
                                     <div className="flex items-center gap-2">
                                        <Label className="text-sm font-black text-slate-800">{k.label}</Label>
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                             <div className="cursor-help text-slate-300 hover:text-indigo-500 transition-colors"><Info className="h-3.5 w-3.5" /></div>
                                          </TooltipTrigger>
                                          <TooltipContent className="rounded-xl p-3 border-slate-100 shadow-xl max-w-[200px]">
                                             <p className="text-[10px] font-bold text-slate-600 leading-relaxed">{k.desc}</p>
                                          </TooltipContent>
                                        </Tooltip>
                                     </div>
                                     <p className="text-[10px] font-bold text-slate-400 leading-tight pr-8">{k.desc}</p>
                                  </div>

                                  <div className="flex items-center gap-4">
                                     {loading ? (
                                        <Skeleton className="h-8 w-24 rounded-lg" />
                                     ) : (
                                        <>
                                           {k.type === "switch" && (
                                              <div className="flex items-center gap-3 bg-slate-100/50 p-1.5 rounded-xl px-3">
                                                 <span className={cn("text-[9px] font-black uppercase tracking-widest", values[k.key] ? "text-emerald-600" : "text-slate-400")}>
                                                    {values[k.key] ? "Фаъол" : "Хомӯш"}
                                                 </span>
                                                 <Switch
                                                    checked={!!values[k.key]}
                                                    onCheckedChange={(v) => setValues(prev => ({ ...prev, [k.key]: v }))}
                                                    className="data-[state=checked]:bg-emerald-500"
                                                 />
                                              </div>
                                           )}
                                           {k.type === "text" && (
                                              <div className="relative">
                                                 <Input
                                                    className="h-10 w-28 rounded-xl bg-slate-50 border-none shadow-inner font-black text-xs text-center text-slate-700"
                                                    placeholder={k.placeholder}
                                                    value={values[k.key] ?? ""}
                                                    onChange={(e) => setValues(prev => ({ ...prev, [k.key]: e.target.value }))}
                                                 />
                                              </div>
                                           )}
                                           {k.type === "select" && (
                                              <Select
                                                 value={values[k.key] ?? k.options?.[0] ?? ""}
                                                 onValueChange={(v) => setValues(prev => ({ ...prev, [k.key]: v }))}
                                              >
                                                 <SelectTrigger className="w-[180px] h-10 rounded-xl bg-slate-50 border-none shadow-inner font-black text-[10px] text-slate-700 uppercase tracking-tighter">
                                                    <SelectValue />
                                                 </SelectTrigger>
                                                 <SelectContent className="rounded-2xl border-slate-100 shadow-2xl p-1">
                                                    {k.options?.map((o) => (
                                                       <SelectItem key={o} value={o} className="rounded-xl text-[10px] font-black text-slate-600 focus:bg-indigo-50 focus:text-indigo-600 uppercase tracking-tighter">
                                                          {o}
                                                       </SelectItem>
                                                    ))}
                                                 </SelectContent>
                                              </Select>
                                           )}
                                        </>
                                     )}
                                  </div>
                               </div>
                            </div>
                         ))}
                      </div>
                   </div>
                </div>
             ))}
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
