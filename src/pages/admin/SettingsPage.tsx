import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { SmartBadge } from "@/components/smart";
import { 
  Settings, Save, RefreshCw, Building2, 
  GraduationCap, Wallet, ShieldCheck, 
  Globe, Clock, LayoutGrid, Info, 
  CheckCircle2, AlertCircle, Lock, 
  Palette, Database, BellRing, UserCheck,
  FileSpreadsheet, Zap, History, MousePointer2,
  BookOpen, Calculator, Calendar, Timer,
  Mail, MessageSquare, Monitor, Layers,
  Key, Radio, Loader2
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

const SETTINGS_STRUCTURE = [
  {
    id: "identity",
    title: "Шиносномаи Муассиса",
    icon: Building2,
    keys: [
      { key: "university_name", label: "Номи пурраи донишгоҳ", type: "text", desc: "Дар тамоми ҳуҷҷатҳо ва саҳифаҳо истифода мешавад" },
      { key: "university_short_name", label: "Номи кӯтоҳ (Абревиатура)", type: "text", desc: "Масалан: ТНУ, ТТУ, ДМТ" },
      { key: "university_address", label: "Суроғаи расмӣ", type: "text", desc: "Дар поёни транскриптҳо нишон дода мешавад" },
    ]
  },
  {
    id: "academic",
    title: "Давраи Академӣ",
    icon: GraduationCap,
    keys: [
      { key: "current_academic_year", label: "Соли таҳсили ҷорӣ", type: "select", options: ["2023-2024", "2024-2025", "2025-2026"], desc: "Соли таҳсиле, ки айни замон фаъол аст" },
      { key: "current_semester", label: "Семестри ҷорӣ", type: "select", options: ["1", "2"], desc: "Семестри фаъол барои рейтинг ва ҷадвал" },
      { key: "registration_open", label: "Бақайдгирӣ фаъол аст", type: "switch", desc: "Иҷозати бақайдгирии донишҷӯён ба фанҳо" },
    ]
  },
  {
    id: "grading",
    title: "Имтиҳон ва Баҳогузорӣ",
    icon: Calculator,
    keys: [
      { key: "min_passing_score", label: "Балли гузариш (Passing Score)", type: "number", desc: "Минималӣ балл барои супоридани фан" },
      { key: "exam_duration_mins", label: "Давомнокии имтиҳон (дақиқа)", type: "number", desc: "Вақти стандартӣ барои як имтиҳон" },
      { key: "retakes_allowed", label: "Иҷозати имтиҳони дубора", type: "switch", desc: "Фаъол кардани имконияти супоридани такрорӣ" },
    ]
  },
  {
    id: "journal",
    title: "Журнал ва Давомот",
    icon: BookOpen,
    keys: [
      { key: "journal_edit_limit_hours", label: "Лимити ислоҳ (соат)", type: "number", desc: "То чанд соат устод метавонад баҳоро иваз кунад" },
      { key: "nb_threshold_pct", label: "Остонаи НБ (%)", type: "number", desc: "Фоизи дарсшикании ҷоиз пеш аз блок" },
      { key: "attendance_required", label: "Назорати давомот", type: "switch", desc: "Оё иштирок дар дарс ҳатмӣ аст?" },
    ]
  },
  {
    id: "financial",
    title: "Танзимоти Молиявӣ",
    icon: Wallet,
    keys: [
      { key: "currency_symbol", label: "Асъори система", type: "text", placeholder: "TJS", desc: "Асъоре, ки дар шартномаҳо нишон дода мешавад" },
      { key: "payment_deadline_days", label: "Мӯҳлати пардохт (рӯз)", type: "number", desc: "Мӯҳлати ниҳоӣ барои пардохти шартнома" },
      { key: "contract_auto_block", label: "Блоки автоматии қарздорон", type: "switch", desc: "Манъи дастрасӣ барои донишҷӯёни қарздор" },
    ]
  },
  {
    id: "communications",
    title: "Огоҳиномаҳо ва Паёмҳо",
    icon: BellRing,
    keys: [
      { key: "sms_notifications_enabled", label: "SMS Огоҳиномаҳо", type: "switch", desc: "Фиристодани паёмҳои матнӣ ба телефон" },
      { key: "push_notifications_enabled", label: "Push Огоҳиномаҳо", type: "switch", desc: "Паёмҳои дохилибраузерӣ ва мобилӣ" },
      { key: "system_email_sender", label: "Email-и фиристонанда", type: "text", desc: "Email-е, ки аз номи он хабарҳо мераванд" },
    ]
  },
  {
    id: "system",
    title: "Система ва Амният",
    icon: ShieldCheck,
    keys: [
      { key: "maintenance_mode", label: "Ҳолати техникӣ (Maintenance)", type: "switch", desc: "Хомӯш кардани дастрасӣ барои ҳама ба ҷуз админҳо" },
      { key: "default_language", label: "Забони асосӣ", type: "select", options: ["tg", "ru", "en"], desc: "Забони пешфарзи интерфейс" },
      { key: "two_factor_auth_required", label: "Тасдиқи 2-марҳилагӣ (2FA)", type: "switch", desc: "Ҳатмӣ кардани 2FA барои маъмурият" },
    ]
  }
];

export default function SettingsPage() {
  const { user } = useAuth();
  const [values, setValues] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirtyKeys, setDirtyKeys] = useState<Set<string>>(new Set());
  const [activeTab, setActiveTab] = useState("identity");

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.from("system_settings").select("key, value");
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

  const handleChange = (key: string, value: any) => {
    setValues(prev => ({ ...prev, [key]: value }));
    setDirtyKeys(prev => new Set(prev).add(key));
  };

  const handleSave = async () => {
    if (dirtyKeys.size === 0) return;
    setSaving(true);
    let successCount = 0;
    try {
      for (const key of Array.from(dirtyKeys)) {
        const { error } = await supabase
          .from("system_settings")
          .upsert({ 
            key, 
            value: values[key], 
            updated_by: user?.id, 
            updated_at: new Date().toISOString() 
          }, { onConflict: "key" });
        
        if (!error) successCount++;
      }
      if (successCount > 0) {
        toast.success(`Танзимот бомуваффақият сабт шуд (${successCount})`);
        setDirtyKeys(new Set());
      }
    } catch (e: any) {
      toast.error(e.message);
    }
    setSaving(false);
  };

  return (
    <TooltipProvider>
      <div className="premium-page animate-in fade-in duration-500">
        <div className="max-w-[1440px] mx-auto space-y-10 px-6 pb-24">

          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
               <div className="w-14 h-14 rounded-2xl bg-slate-900 flex items-center justify-center text-white shadow-xl shadow-slate-900/20 ring-4 ring-slate-50">
                  <Settings className="h-7 w-7" />
               </div>
               <div>
                  <h1 className="text-2xl font-black tracking-tight text-slate-900 leading-none">Танзимоти Глобалӣ</h1>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-2 flex items-center gap-2">
                     <Lock className="h-3.5 w-3.5 text-indigo-500" /> Unified System Control & Master Policy
                  </p>
               </div>
            </div>

            <div className="flex items-center gap-3">
               {dirtyKeys.size > 0 && (
                 <p className="text-[9px] font-black text-amber-500 uppercase tracking-widest mr-4 animate-pulse">
                    Тағйиротҳои сабтнашуда: {dirtyKeys.size}
                 </p>
               )}
               <Button 
                  onClick={handleSave} 
                  disabled={saving || loading || dirtyKeys.size === 0}
                  className="h-11 px-8 rounded-xl bg-indigo-600 text-white font-black text-[10px] uppercase tracking-widest gap-2 shadow-xl shadow-indigo-600/20 hover:shadow-indigo-600/30 transition-all"
               >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Ҳамаро Сабт Кун
               </Button>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 bg-white/50 backdrop-blur-md p-1.5 rounded-[1.5rem] border border-white shadow-sm overflow-x-auto no-scrollbar">
             {SETTINGS_STRUCTURE.map((group) => (
                <button
                   key={group.id}
                   onClick={() => setActiveTab(group.id)}
                   className={cn(
                      "flex items-center gap-2.5 px-5 h-11 rounded-xl transition-all whitespace-nowrap",
                      activeTab === group.id 
                        ? "bg-slate-900 text-white shadow-lg shadow-slate-900/20" 
                        : "text-slate-400 hover:text-slate-600 hover:bg-slate-100/50"
                   )}
                >
                   <group.icon className={cn("h-4 w-4", activeTab === group.id ? "text-indigo-400" : "text-slate-400")} />
                   <span className="text-[10px] font-black uppercase tracking-widest">{group.title}</span>
                </button>
             ))}
          </div>

          {/* Active Settings Panel */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
             
             {/* Main Settings List */}
             <div className="lg:col-span-2 space-y-6 animate-in slide-in-from-bottom-2 duration-500">
                {SETTINGS_STRUCTURE.filter(g => g.id === activeTab).map((group) => (
                   <div key={group.id} className="space-y-4">
                      <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-2xl shadow-slate-200/20 overflow-hidden">
                         <div className="divide-y divide-slate-50">
                            {group.keys.map((k) => (
                               <div key={k.key} className={cn("p-8 hover:bg-slate-50/50 transition-all group", dirtyKeys.has(k.key) && "bg-amber-50/30")}>
                                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                                     <div className="space-y-1.5 flex-1">
                                        <div className="flex items-center gap-2">
                                           <Label className="text-sm font-black text-slate-800">{k.label}</Label>
                                           {dirtyKeys.has(k.key) && <div className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />}
                                        </div>
                                        <p className="text-[10px] font-bold text-slate-400 leading-tight pr-8">{k.desc}</p>
                                     </div>

                                     <div className="flex items-center gap-4">
                                        {loading ? (
                                           <Skeleton className="h-10 w-32 rounded-lg" />
                                        ) : (
                                           <>
                                              {k.type === "switch" && (
                                                 <div className="flex items-center gap-3 bg-slate-100/50 p-1.5 rounded-xl px-3 border border-slate-100">
                                                    <span className={cn("text-[9px] font-black uppercase tracking-widest", (values[k.key] === "true" || values[k.key] === true) ? "text-emerald-600" : "text-slate-400")}>
                                                       {(values[k.key] === "true" || values[k.key] === true) ? "Фаъол" : "Хомӯш"}
                                                    </span>
                                                    <Switch
                                                       checked={values[k.key] === "true" || values[k.key] === true}
                                                       onCheckedChange={(v) => handleChange(k.key, v)}
                                                       className="data-[state=checked]:bg-emerald-500"
                                                    />
                                                 </div>
                                              )}
                                              {k.type === "text" && (
                                                 <Input
                                                    className={cn("h-11 w-64 rounded-xl bg-slate-50 border-none shadow-inner font-bold text-xs text-slate-700 focus:bg-white focus:ring-1 focus:ring-indigo-500/20 transition-all", dirtyKeys.has(k.key) && "ring-1 ring-amber-500/30")}
                                                    placeholder={k.placeholder}
                                                    value={values[k.key] ?? ""}
                                                    onChange={(e) => handleChange(k.key, e.target.value)}
                                                 />
                                              )}
                                              {k.type === "number" && (
                                                 <Input
                                                    type="number"
                                                    className="h-11 w-24 rounded-xl bg-slate-50 border-none shadow-inner font-black text-xs text-center text-slate-700"
                                                    value={values[k.key] ?? ""}
                                                    onChange={(e) => handleChange(k.key, e.target.value)}
                                                 />
                                              )}
                                              {k.type === "select" && (
                                                 <Select
                                                    value={values[k.key] ?? ""}
                                                    onValueChange={(v) => handleChange(k.key, v)}
                                                 >
                                                    <SelectTrigger className="w-[180px] h-11 rounded-xl bg-slate-50 border-none shadow-inner font-black text-[10px] text-slate-700 uppercase tracking-tighter">
                                                       <SelectValue placeholder="Интихоб..." />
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

             {/* Sidebar Info & Status */}
             <div className="space-y-6">
                <div className="p-8 rounded-[2.5rem] bg-indigo-600 text-white shadow-2xl shadow-indigo-500/20 relative overflow-hidden group">
                   <div className="absolute -right-10 -top-10 w-40 h-40 bg-white/10 rounded-full blur-3xl group-hover:scale-150 transition-all duration-700" />
                   <div className="relative z-10">
                      <div className="flex items-center gap-3 mb-6">
                         <Zap className="h-5 w-5 text-indigo-200" />
                         <span className="text-[10px] font-black uppercase tracking-widest text-indigo-100">Live Status</span>
                      </div>
                      <div className="space-y-4">
                         {[
                           { 
                             l: "Система", 
                             v: (values["maintenance_mode"] === "true" || values["maintenance_mode"] === true) ? "Under Service" : "Active & Live", 
                             c: (values["maintenance_mode"] === "true" || values["maintenance_mode"] === true) ? "text-rose-200" : "text-emerald-200" 
                           },
                           { 
                             l: "Семестр", 
                             v: values["current_semester"] ? `${values["current_semester"]}-юм Семестр` : "Танзим нашуда", 
                             c: "text-white" 
                           },
                           { 
                             l: "Соли таҳсил", 
                             v: values["current_academic_year"] || "Танзим нашуда", 
                             c: "text-white" 
                           },
                           { 
                             l: "Бақайдгирӣ", 
                             v: (values["registration_open"] === "true" || values["registration_open"] === true) ? "Open" : "Closed", 
                             c: (values["registration_open"] === "true" || values["registration_open"] === true) ? "text-emerald-200" : "text-indigo-200" 
                           },
                         ].map((st, i) => (
                            <div key={i} className="flex justify-between items-center border-b border-white/10 pb-3">
                               <span className="text-[9px] font-bold text-indigo-200 uppercase">{st.l}</span>
                               <span className={cn("text-xs font-black", st.c)}>{st.v}</span>
                            </div>
                         ))}
                      </div>
                   </div>
                </div>

                <div className="p-8 rounded-[2.5rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20">
                   <div className="flex items-center gap-3 mb-6">
                      <History className="h-5 w-5 text-slate-400" />
                      <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Техникӣ</span>
                   </div>
                   <div className="space-y-4">
                      <div className="flex items-center gap-4">
                         <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 border border-slate-100">
                            <Database className="h-5 w-5" />
                         </div>
                         <div>
                            <p className="text-[10px] font-black text-slate-900 leading-none">Database Engine</p>
                            <p className="text-[8px] font-bold text-slate-400 mt-1 uppercase">Supabase Realtime</p>
                         </div>
                      </div>
                      <div className="flex items-center gap-4">
                         <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 border border-slate-100">
                            <Radio className="h-5 w-5" />
                         </div>
                         <div>
                            <p className="text-[10px] font-black text-slate-900 leading-none">Network Status</p>
                            <p className="text-[8px] font-bold text-emerald-500 mt-1 uppercase">Connected (21ms)</p>
                         </div>
                      </div>
                   </div>
                </div>

                <div className="p-8 rounded-[2.5rem] bg-slate-50 border border-slate-100 border-dashed">
                   <div className="flex items-center gap-3 mb-3">
                      <Info className="h-4 w-4 text-slate-400" />
                      <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Маълумот</span>
                   </div>
                   <p className="text-[10px] font-medium text-slate-400 leading-relaxed">
                      Ҳар як тағйирот дар ин бахш ба тамоми донишгоҳ таъсир мерасонад. Лутфан пеш аз сабт дурустии маълумотро тафтиш кунед.
                   </p>
                </div>
             </div>

          </div>

        </div>
      </div>
    </TooltipProvider>
  );
}
