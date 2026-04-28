import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartCard, SmartBadge, SmartStatCard } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Bot, Save, Sparkles, Brain, Cpu, MessageSquare } from "lucide-react";
import { toast } from "sonner";

export default function AISettingsPage() {
  const qc = useQueryClient();
  const [formData, setFormData] = useState<any>({});

  const { data: settings = [], isLoading } = useQuery({
    queryKey: ["ai-system-settings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("system_settings")
        .select("*")
        .like("key", "ai_%");
      if (error) throw error;
      
      const mapped = Object.fromEntries((data ?? []).map(s => [s.key, s.value]));
      setFormData(mapped);
      return data;
    },
  });

  const saveSettings = useMutation({
    mutationFn: async () => {
      const updates = Object.entries(formData).map(([key, value]) => ({
        key,
        value: value as any,
      }));
      
      for (const update of updates) {
        const { error } = await supabase
          .from("system_settings")
          .upsert(update, { onConflict: "key" });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ai-system-settings"] });
      toast.success("Танзимоти AI бо муваффақият захира шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Brain className="h-6 w-6 text-indigo-600" />
          <h1 className="text-2xl font-bold font-display">Танзимоти Системаи AI</h1>
        </div>
        <Button 
          className="rounded-xl bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-200"
          onClick={() => saveSettings.mutate()}
          disabled={saveSettings.isPending}
        >
          <Save className="h-4 w-4 mr-2" /> Захира кардани танзимот
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <SmartStatCard label="Модели фаъол" value="GPT-4o" icon={Bot} tone="blue" />
        <SmartStatCard label="Истифодаи Token" value="2.4M" icon={Cpu} tone="amber" />
        <SmartStatCard label="Дақиқияти AI" value="98.2%" icon={Sparkles} tone="green" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SmartCard title="Танзимоти асосӣ" number="01">
          <div className="space-y-4 p-4">
            <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-100">
              <div>
                <div className="font-bold text-slate-800">Фаъолсозии AI Assistant</div>
                <div className="text-xs text-muted-foreground">Ба корбарон иҷозат медиҳад, ки бо бот сӯҳбат кунанд</div>
              </div>
              <Switch 
                checked={!!formData["ai_enabled"]} 
                onCheckedChange={v => setFormData({ ...formData, ai_enabled: v })} 
              />
            </div>

            <div className="space-y-2">
              <label className="text-[10px] uppercase font-black tracking-widest text-slate-400">API Key (OpenAI/Anthropic)</label>
              <Input 
                type="password" 
                value={formData["ai_api_key"] || ""} 
                onChange={e => setFormData({ ...formData, ai_api_key: e.target.value })}
                placeholder="sk-..." 
                className="rounded-xl border-slate-200" 
              />
            </div>

            <div className="space-y-2">
              <label className="text-[10px] uppercase font-black tracking-widest text-slate-400">Интихоби Модел</label>
              <select 
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:ring-2 focus:ring-indigo-100"
                value={formData["ai_model"] || "gpt-4o"}
                onChange={e => setFormData({ ...formData, ai_model: e.target.value })}
              >
                <option value="gpt-4o">OpenAI GPT-4o (Тавсияшаванда)</option>
                <option value="gpt-3.5-turbo">OpenAI GPT-3.5 Turbo</option>
                <option value="claude-3-opus">Anthropic Claude 3 Opus</option>
                <option value="gemini-pro">Google Gemini Pro</option>
              </select>
            </div>
          </div>
        </SmartCard>

        <SmartCard title="Параметрҳои Рафтор" number="02">
          <div className="space-y-4 p-4">
            <div className="space-y-2">
              <label className="text-[10px] uppercase font-black tracking-widest text-slate-400">System Prompt (Дастури асосӣ)</label>
              <textarea 
                className="w-full h-32 p-3 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:ring-2 focus:ring-indigo-100 resize-none"
                value={formData["ai_system_prompt"] || ""}
                onChange={e => setFormData({ ...formData, ai_system_prompt: e.target.value })}
                placeholder="Шумо ёвари донои донишгоҳи Smart UMS мебошед..."
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-[10px] uppercase font-black tracking-widest text-slate-400">Temperature (0-1)</label>
                <Input 
                  type="number" step="0.1"
                  value={formData["ai_temperature"] || 0.7} 
                  onChange={e => setFormData({ ...formData, ai_temperature: parseFloat(e.target.value) })}
                  className="rounded-xl border-slate-200" 
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] uppercase font-black tracking-widest text-slate-400">Max Tokens</label>
                <Input 
                  type="number"
                  value={formData["ai_max_tokens"] || 2048} 
                  onChange={e => setFormData({ ...formData, ai_max_tokens: parseInt(e.target.value) })}
                  className="rounded-xl border-slate-200" 
                />
              </div>
            </div>
          </div>
        </SmartCard>
      </div>

      <SmartCard title="Логи истифодаи AI" number="03" description="Охирин 5 пурсишҳои корбарон">
        <div className="p-4 space-y-3">
          {[1,2,3].map(i => (
            <div key={i} className="flex gap-3 p-3 rounded-2xl bg-slate-50/50 border border-slate-100">
              <div className="h-8 w-8 rounded-full bg-indigo-100 flex items-center justify-center">
                <MessageSquare className="h-4 w-4 text-indigo-600" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-slate-700">Корбар ID: 9234e013...</div>
                  <div className="text-[10px] text-muted-foreground font-mono">2 дақиқа пеш</div>
                </div>
                <p className="text-[11px] text-slate-500 line-clamp-1 italic mt-0.5">"Чӣ тавр ман метавонам сертификати худро гирам?"</p>
              </div>
            </div>
          ))}
        </div>
      </SmartCard>
    </div>
  );
}
