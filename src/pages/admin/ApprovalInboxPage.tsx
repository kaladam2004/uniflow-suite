import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { SmartBadge, useConfirm } from "@/components/smart";
import { 
  CheckCircle, XCircle, FileText, Info, 
  Search, ShieldCheck, Zap, Clock, 
  Filter, Loader2, GraduationCap, 
  LayoutGrid, Activity, Eye, ArrowUpRight,
  UserCheck, ShieldAlert, Building2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useState } from "react";
import { cn, initials } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const PAGE_SIZE = 15;

export default function ApprovalInboxPage() {
  const { roles, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const isSuperAdmin = hasAnyRole(["super_admin"]);
  const deanRole = roles.find(r => ["dean", "vice_dean"].includes(r.role));
  
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [filterFaculty, setFilterFaculty] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("draft");

  // Fetch faculties for filtering (Super Admin only)
  const { data: faculties = [] } = useQuery({
    queryKey: ["faculties-list"],
    enabled: isSuperAdmin,
    queryFn: async () => {
      const { data } = await supabase.from("faculties").select("id, name_tg").order("name_tg");
      return data || [];
    }
  });

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["approval-inbox-premium-v2", isSuperAdmin, deanRole?.faculty_id, filterFaculty, filterType, filterStatus],
    queryFn: async () => {
      let query = supabase
        .from("student_orders")
        .select(`
          *,
          student:students!inner(
            student_id_number,
            faculty_id,
            faculty:faculties(name_tg),
            profile:profiles!students_profile_fkey(first_name, last_name, avatar_url)
          )
        `);

      if (filterStatus !== "all") {
        query = query.eq("status", filterStatus as any);
      }

      if (filterType !== "all") {
        query = query.eq("order_type", filterType as any);
      }

      if (isSuperAdmin) {
        if (filterFaculty !== "all") {
          query = query.eq("student.faculty_id", filterFaculty);
        }
      } else if (deanRole?.faculty_id) {
        query = query.eq("student.faculty_id", deanRole.faculty_id);
      }

      const { data, error } = await query.order("created_at", { ascending: false });

      if (error) throw error;
      return data || [];
    },
  });

  const processOrder = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      if (isSuperAdmin) throw new Error("Super Admin танҳо метавонад бубинад.");
      const { error } = await supabase
        .from("student_orders")
        .update({ status: status as any })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["approval-inbox-premium"] });
      toast.success("Амал бомуваффақият иҷро шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const filteredOrders = orders.filter((o: any) => 
    (o.order_number || "").toLowerCase().includes(search.toLowerCase()) ||
    (`${o.student?.profile?.last_name || ""} ${o.student?.profile?.first_name || ""}`).toLowerCase().includes(search.toLowerCase())
  );

  const paged = filteredOrders.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <div className="premium-page animate-in fade-in duration-500">
      <div className="max-w-[1440px] mx-auto space-y-8 px-6">

        {/* Header */}
        <div className="flex flex-col gap-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
               <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-600 shadow-sm border border-indigo-500/10"><CheckCircle className="h-6 w-6" /></div>
               <div>
                  <h1 className="text-2xl font-black tracking-tight text-slate-900 leading-none">Қуттии тасдиқот</h1>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1.5 flex items-center gap-2">
                     <ShieldCheck className="h-3 w-3 text-emerald-500" /> 
                     {isSuperAdmin ? "Назорати умумии дархостҳо (Танҳо дидан)" : "Баррасии фармонҳои донишҷӯён"}
                  </p>
               </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative group">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <Input
                  placeholder="Ҷустуҷӯи фармон..."
                  className="h-10 pl-10 w-[260px] rounded-xl bg-white border border-slate-100 shadow-sm font-bold text-xs focus:bg-white"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              {isSuperAdmin && (
                <SmartBadge variant="indigo" className="h-10 px-4 rounded-xl font-black text-[9px] uppercase tracking-widest gap-2 border-none bg-indigo-50 text-indigo-600">
                   <ShieldAlert className="h-3.5 w-3.5" /> Read Only Mode
                </SmartBadge>
              )}
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center gap-3 bg-white/50 backdrop-blur-md p-3 rounded-[1.8rem] border border-white/60 shadow-sm">
             <div className="flex items-center gap-2 px-3 text-slate-400 font-black text-[9px] uppercase tracking-widest border-r border-slate-200">
                <Filter className="h-3.5 w-3.5" /> Филтр:
             </div>
             
             {isSuperAdmin && (
               <Select value={filterFaculty} onValueChange={setFilterFaculty}>
                 <SelectTrigger className="h-10 w-[200px] rounded-xl bg-white border-none shadow-sm font-black text-[10px]">
                   <SelectValue placeholder="Факултет" />
                 </SelectTrigger>
                 <SelectContent className="rounded-xl border-slate-100 font-bold">
                   <SelectItem value="all">Ҳама Факултетҳо</SelectItem>
                   {faculties.map((f: any) => (
                     <SelectItem key={f.id} value={f.id}>{f.name_tg}</SelectItem>
                   ))}
                 </SelectContent>
               </Select>
             )}

             <Select value={filterType} onValueChange={setFilterType}>
               <SelectTrigger className="h-10 w-[160px] rounded-xl bg-white border-none shadow-sm font-black text-[10px]">
                 <SelectValue placeholder="Намуд" />
               </SelectTrigger>
               <SelectContent className="rounded-xl border-slate-100 font-bold">
                 <SelectItem value="all">Ҳама Намудҳо</SelectItem>
                 <SelectItem value="order">Фармонҳо</SelectItem>
                 <SelectItem value="application">Аризаҳо</SelectItem>
                 <SelectItem value="document">Ҳуҷҷатҳо</SelectItem>
               </SelectContent>
             </Select>

             <Select value={filterStatus} onValueChange={setFilterStatus}>
               <SelectTrigger className="h-10 w-[160px] rounded-xl bg-white border-none shadow-sm font-black text-[10px]">
                 <SelectValue placeholder="Ҳолат" />
               </SelectTrigger>
               <SelectContent className="rounded-xl border-slate-100 font-bold">
                 <SelectItem value="all">Ҳама Ҳолатҳо</SelectItem>
                 <SelectItem value="draft">Дар навбат (Pending)</SelectItem>
                 <SelectItem value="approved">Тасдиқшуда</SelectItem>
                 <SelectItem value="archived">Радшуда</SelectItem>
               </SelectContent>
             </Select>

             {(filterFaculty !== "all" || filterType !== "all" || filterStatus !== "draft") && (
               <Button 
                variant="ghost" 
                onClick={() => { setFilterFaculty("all"); setFilterType("all"); setFilterStatus("draft"); }}
                className="h-10 px-4 rounded-xl text-slate-400 hover:text-rose-500 font-black text-[9px] uppercase tracking-widest"
               >
                 Тоза кардан
               </Button>
             )}
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
           {[
             { label: "Дар навбат", value: orders.length, icon: Clock, tone: "amber" },
             { label: "Фармонҳо", value: orders.filter(o=>(o.order_type as string) === 'order').length, icon: FileText, tone: "blue" },
             { label: "Аризаҳо", value: orders.filter(o=>(o.order_type as string) !== 'order').length, icon: Zap, tone: "violet" },
             { label: "Ҳолат", value: "Draft", icon: Activity, tone: "emerald" },
           ].map((s, i) => (
             <div key={i} className="p-5 rounded-[2rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 flex items-center gap-5 group cursor-default">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg", 
                  s.tone === "blue" ? "bg-blue-500 shadow-blue-500/20" : 
                  s.tone === "amber" ? "bg-amber-500 shadow-amber-500/20" : 
                  s.tone === "violet" ? "bg-violet-500 shadow-violet-500/20" : "bg-emerald-500 shadow-emerald-500/20")}>
                   <s.icon className="h-5 w-5" />
                </div>
                <div>
                   <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{s.label}</p>
                   <p className="text-xl font-black text-slate-800 leading-none mt-1">{s.value}</p>
                </div>
             </div>
           ))}
        </div>

        {/* Approvals Table */}
        <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-2xl shadow-slate-200/20 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                <th className="text-left py-5 px-8 text-[10px] font-black text-slate-400 uppercase tracking-widest">Фармон</th>
                <th className="text-left py-5 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Донишҷӯ</th>
                {isSuperAdmin && <th className="text-left py-5 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Факултет</th>}
                <th className="text-left py-5 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Намуд / Сабаб</th>
                <th className="text-right py-5 px-8 text-[10px] font-black text-slate-400 uppercase tracking-widest">Амалҳо</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}><td colSpan={isSuperAdmin ? 5 : 4} className="p-4"><Skeleton className="h-12 w-full rounded-xl" /></td></tr>
                ))
              ) : paged.length === 0 ? (
                <tr>
                  <td colSpan={isSuperAdmin ? 5 : 4} className="py-24 text-center">
                     <CheckCircle className="h-12 w-12 mx-auto mb-4 text-slate-100" />
                     <p className="text-slate-400 font-black uppercase tracking-widest text-[10px]">Дархости нав нест</p>
                  </td>
                </tr>
              ) : (
                paged.map((o: any) => (
                  <tr key={o.id} className="group hover:bg-slate-50/50 transition-colors">
                    <td className="py-5 px-8">
                      <div className="flex flex-col">
                        <span className="text-xs font-black text-slate-800">#{o.order_number || "Draft"}</span>
                        <span className="text-[10px] font-bold text-slate-400 mt-1">{new Date(o.created_at).toLocaleDateString()}</span>
                      </div>
                    </td>
                    <td className="py-5 px-4">
                       <div className="flex items-center gap-3">
                          <Avatar className="h-9 w-9 rounded-xl border border-white shadow-sm ring-1 ring-slate-100">
                             <AvatarFallback className="bg-indigo-50 text-indigo-600 font-black text-[10px]">
                                {initials(o.student?.profile?.last_name, o.student?.profile?.first_name)}
                             </AvatarFallback>
                          </Avatar>
                          <div>
                             <p className="text-[11px] font-black text-slate-900 leading-tight">{o.student?.profile?.last_name} {o.student?.profile?.first_name}</p>
                             <p className="text-[9px] font-bold text-slate-400 mt-0.5 tracking-tighter">{o.student?.student_id_number}</p>
                          </div>
                       </div>
                    </td>
                    {isSuperAdmin && (
                      <td className="py-5 px-4">
                         <div className="flex items-center gap-2">
                            <Building2 className="h-3.5 w-3.5 text-slate-300" />
                            <span className="text-[10px] font-black text-slate-600 uppercase tracking-tighter">{o.student?.faculty?.name_tg || "—"}</span>
                         </div>
                      </td>
                    )}
                    <td className="py-5 px-4">
                       <div className="flex flex-col gap-1.5">
                          <SmartBadge variant="neutral" className="w-fit text-[8px] font-black uppercase tracking-widest">
                             {(o.order_type || "General").replace('_', ' ')}
                          </SmartBadge>
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div className="text-[10px] font-medium text-slate-400 truncate max-w-[180px] cursor-help">
                                  {o.reason || "Сабаб зикр нашудааст"}
                                </div>
                              </TooltipTrigger>
                              <TooltipContent className="rounded-xl p-3 shadow-xl border-slate-100"><p className="max-w-xs text-xs font-medium">{o.reason}</p></TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                       </div>
                    </td>
                    <td className="py-5 px-8 text-right">
                       {isSuperAdmin ? (
                         <div className="flex items-center justify-end gap-2 text-slate-300">
                            <Eye className="h-4 w-4" />
                            <span className="text-[9px] font-black uppercase tracking-widest">View Only</span>
                         </div>
                       ) : (
                         <div className="flex items-center justify-end gap-2">
                           <Button 
                             variant="ghost" 
                             size="sm" 
                             className="h-9 px-4 rounded-xl text-rose-500 hover:bg-rose-50 font-black text-[9px] uppercase tracking-widest gap-2"
                             onClick={() => processOrder.mutate({ id: o.id, status: "archived" })}
                           >
                             <XCircle className="h-4 w-4" /> Рад кардан
                           </Button>
                           <Button 
                             size="sm" 
                             className="h-9 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-black text-[9px] uppercase tracking-widest gap-2 shadow-lg shadow-emerald-500/20"
                             onClick={() => processOrder.mutate({ id: o.id, status: "approved" })}
                           >
                             <CheckCircle className="h-4 w-4" /> Тасдиқ
                           </Button>
                         </div>
                       )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
