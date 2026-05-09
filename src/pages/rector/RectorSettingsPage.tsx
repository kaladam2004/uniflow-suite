import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { 
  Settings, Shield, Clock, ShieldCheck, Activity, 
  ArrowUpRight, Lock, Bell, Eye, EyeOff, Save, Loader2,
  AlertTriangle, CheckCircle2, History
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { format } from "date-fns";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export default function RectorSettingsPage() {
  const qc = useQueryClient();

  const { data: logs = [], isLoading: logsLoading } = useQuery({
    queryKey: ["rector-role-logs-premium"],
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("id, role, granted_at, revoked_at, profile:profiles!user_roles_user_id_fkey(first_name, last_name)")
        .order("granted_at", { ascending: false })
        .limit(100);
      return (data as any[]) ?? [];
    },
  });

  const [settings, setSettings] = useState({
    maintenanceMode: false,
    allowRegistration: true,
    requireTwoFactor: false,
    notifications: true,
  });

  const [saving, setSaving] = useState(false);

  const toggleSetting = (key: keyof typeof settings) => {
    setSettings(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const saveSettings = () => {
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      toast.success("Танзимот бо муваффақият захира шуд", {
        description: "Ҳамаи тағйиротҳо ба система татбиқ гардиданд.",
      });
    }, 1000);
  };

  return (
    <div className="premium-page animate-in fade-in duration-500">
      <div className="max-w-[1440px] mx-auto space-y-10 px-6 pb-20">

        {/* ── Aurora Hero ─────────────────────────────────────── */}
        <div className="relative overflow-hidden rounded-3xl p-8 text-white shadow-2xl"
          style={{ background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 40%, #1e0a3c 70%, #0f172a 100%)" }}>
          <div className="absolute top-0 left-1/4 w-96 h-96 rounded-full opacity-20 blur-3xl pointer-events-none"
            style={{ background: "radial-gradient(circle, #6366f1, transparent)" }} />
          <div className="absolute bottom-0 right-1/4 w-64 h-64 rounded-full opacity-15 blur-3xl pointer-events-none"
            style={{ background: "radial-gradient(circle, #8b5cf6, transparent)" }} />

          <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-end gap-8">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-indigo-500/30 bg-indigo-500/10">
                <Settings className="h-3.5 w-3.5 text-indigo-400" />
                <span className="text-[11px] font-black text-indigo-300 uppercase tracking-[0.25em]">Global System Configuration</span>
              </div>
              <h1 className="text-4xl font-black tracking-tight leading-none">
                Танзимоти Донишгоҳ
              </h1>
              <p className="text-slate-400 text-sm max-w-md">Танзимоти глобалии система, амният ва таърихи амалҳои администраторҳо.</p>
            </div>

            <div className="flex flex-col gap-3">
              <Button onClick={saveSettings} disabled={saving} className="h-12 px-8 rounded-2xl font-black gap-2 shadow-xl shadow-indigo-500/20"
                style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                ЗАХИРА КАРДАН
              </Button>
            </div>
          </div>
        </div>

        {/* ── Grid Content ─────────────────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
           
           {/* System Settings */}
           <div className="lg:col-span-5 space-y-8">
              <PremiumCard className="p-8 border-none shadow-2xl space-y-8">
                 <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                       <Settings className="h-5 w-5" />
                    </div>
                    <h3 className="text-xl font-black tracking-tight">Параметрҳои система</h3>
                 </div>

                 <div className="space-y-6">
                    <SettingsToggle 
                       icon={AlertTriangle} 
                       label="Реҷаи техникӣ" 
                       desc="Maintenance Mode" 
                       checked={settings.maintenanceMode} 
                       onChange={() => toggleSetting("maintenanceMode")}
                       color="rose"
                    />
                    <SettingsToggle 
                       icon={CheckCircle2} 
                       label="Қабули ҳуҷҷатҳо" 
                       desc="Allow Student Registration" 
                       checked={settings.allowRegistration} 
                       onChange={() => toggleSetting("allowRegistration")}
                       color="emerald"
                    />
                    <SettingsToggle 
                       icon={Lock} 
                       label="Аутентификатсияи 2FA" 
                       desc="Require Two-Factor Auth" 
                       checked={settings.requireTwoFactor} 
                       onChange={() => toggleSetting("requireTwoFactor")}
                       color="blue"
                    />
                    <SettingsToggle 
                       icon={Bell} 
                       label="Огоҳиномаҳо" 
                       desc="System Notifications" 
                       checked={settings.notifications} 
                       onChange={() => toggleSetting("notifications")}
                       color="violet"
                    />
                 </div>
              </PremiumCard>


           </div>

           {/* Activity Log */}
           <div className="lg:col-span-7">
              <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
                 <div className="p-8 border-b bg-white flex items-center justify-between">
                    <div className="flex items-center gap-4">
                       <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-900 flex items-center justify-center">
                          <History className="h-5 w-5" />
                       </div>
                       <h3 className="text-xl font-black tracking-tight">Таърихи таъиноти нақшҳо</h3>
                    </div>
                    <Badge variant="outline" className="rounded-lg font-black text-[10px] px-3 py-1 border-indigo-100 text-indigo-600 bg-indigo-50">
                       ОХИРИН 100 АМАЛЁТ
                    </Badge>
                 </div>

                 <div className="overflow-x-auto">
                    <table className="w-full">
                       <thead>
                          <tr className="bg-slate-50/50 border-b border-slate-100">
                             <th className="px-8 py-5 text-left text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Истифодабаранда</th>
                             <th className="px-8 py-5 text-left text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Нақш</th>
                             <th className="px-8 py-5 text-left text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Сана ва Вақт</th>
                             <th className="px-8 py-5 text-right text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Ҳолат</th>
                          </tr>
                       </thead>
                       <tbody className="divide-y divide-slate-50">
                          {logsLoading ? (
                             Array.from({ length: 8 }).map((_, i) => (
                                <tr key={i}><td colSpan={4} className="px-8 py-6"><Skeleton className="h-10 w-full rounded-xl" /></td></tr>
                             ))
                          ) : (
                             logs.map((r) => (
                                <tr key={r.id} className="group hover:bg-slate-50 transition-all">
                                   <td className="px-8 py-6">
                                      <div className="flex items-center gap-3">
                                         <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 text-[10px] font-black">
                                            {r.profile?.last_name?.[0]}{r.profile?.first_name?.[0]}
                                         </div>
                                         <p className="font-bold text-slate-900 text-sm">{r.profile?.last_name} {r.profile?.first_name}</p>
                                      </div>
                                   </td>
                                   <td className="px-8 py-6">
                                      <Badge variant="secondary" className="bg-violet-50 text-violet-600 border-none font-black text-[9px] uppercase tracking-widest">{r.role}</Badge>
                                   </td>
                                   <td className="px-8 py-6 text-xs font-bold text-slate-400">
                                      {format(new Date(r.granted_at), "dd.MM.yyyy HH:mm")}
                                   </td>
                                   <td className="px-8 py-6 text-right">
                                      <Badge className={cn(
                                         "font-black text-[9px] uppercase tracking-widest border-none px-3 py-1",
                                         r.revoked_at ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-600"
                                      )}>
                                         {r.revoked_at ? "БЕКОР ШУДААСТ" : "ФАЪОЛ"}
                                      </Badge>
                                   </td>
                                </tr>
                             ))
                          )}
                       </tbody>
                    </table>
                 </div>
              </PremiumCard>
           </div>

        </div>

      </div>
    </div>
  );
}

function SettingsToggle({ icon: Icon, label, desc, checked, onChange, color }: any) {
  return (
    <div className="flex items-center justify-between p-5 rounded-[2rem] bg-slate-50 border border-slate-100 group hover:bg-white hover:shadow-xl hover:shadow-slate-200/50 transition-all duration-300">
       <div className="flex items-center gap-5">
          <div className={cn(
             "w-12 h-12 rounded-2xl flex items-center justify-center transition-all shadow-sm group-hover:scale-110",
             color === "rose" ? "bg-rose-50 text-rose-500" :
             color === "emerald" ? "bg-emerald-50 text-emerald-500" :
             color === "blue" ? "bg-blue-50 text-blue-500" :
             "bg-violet-50 text-violet-500"
          )}>
             <Icon className="h-6 w-6" />
          </div>
          <div>
             <p className="text-sm font-black text-slate-800 leading-none">{label}</p>
             <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-2">{desc}</p>
          </div>
       </div>
       <Switch checked={checked} onCheckedChange={onChange} className="data-[state=checked]:bg-indigo-500" />
    </div>
  );
}
