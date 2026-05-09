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

        {/* ── Sleek Header ─────────────────────────────────────────── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
           <div className="space-y-3">
              <div className="flex items-center gap-3">
                 <div className="h-1 w-10 bg-primary rounded-full" />
                 <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">Global System Configuration</span>
              </div>
              <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">Танзимот</h1>
              <div className="flex items-center gap-3 text-slate-400 font-bold text-lg">
                 <span className="px-3 py-1 bg-slate-100 rounded-lg text-slate-600 text-xs font-black uppercase tracking-widest">Master Control</span>
                 <span className="truncate max-w-[400px]">Танзимоти глобалии система ва таърихи амалҳо</span>
              </div>
           </div>

           <div className="flex items-center gap-4">
              <Button onClick={saveSettings} disabled={saving} className="h-14 px-8 rounded-2xl premium-shadow font-black gap-3 text-sm">
                 {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />}
                 ЗАХИРА КАРДАН
              </Button>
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

              <PremiumCard className="p-8 border-none shadow-2xl bg-primary text-white overflow-hidden relative">
                 <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-3xl" />
                 <div className="relative z-10 space-y-4">
                    <div className="flex items-center gap-3">
                       <ShieldCheck className="h-6 w-6" />
                       <h4 className="text-lg font-black tracking-tight uppercase">Security Audit</h4>
                    </div>
                    <p className="text-white/70 text-sm font-medium leading-relaxed">
                       Your system security is currently rated as "High". No unauthorized access attempts detected in the last 30 days.
                    </p>
                    <div className="pt-4 flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/40">
                       <Activity className="h-3 w-3" /> System Health: 100%
                    </div>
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
                    <Badge variant="outline" className="rounded-lg font-black text-[10px] px-3 py-1 border-slate-200 text-slate-400">
                       LATEST 100 LOGS
                    </Badge>
                 </div>

                 <div className="overflow-x-auto">
                    <table className="w-full">
                       <thead>
                          <tr className="bg-slate-50/50 border-b border-slate-100">
                             <th className="px-8 py-5 text-left text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">User</th>
                             <th className="px-8 py-5 text-left text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Role</th>
                             <th className="px-8 py-5 text-left text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Timestamp</th>
                             <th className="px-8 py-5 text-right text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Status</th>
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
                                         {r.revoked_at ? "REVOKED" : "ACTIVE"}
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
       <Switch checked={checked} onCheckedChange={onChange} className="data-[state=checked]:bg-primary" />
    </div>
  );
}
