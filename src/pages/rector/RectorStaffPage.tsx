import { useEffect, useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { 
  Users, Search, RefreshCw, Mail, Calendar, 
  ShieldCheck, Filter, Activity, GraduationCap,
  Briefcase, ShieldAlert, ArrowUpRight, ChevronRight,
  UserCheck, UserX, UserPlus, Globe, Building2, MapPin
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn, initials } from "@/lib/utils";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];
type UserStatus = Database["public"]["Enums"]["user_status"];

const ALL_ROLES: AppRole[] = [
  "super_admin", "rector", "academic_council", "dean", "vice_dean",
  "head_of_department", "teacher", "curator", "student", "parent",
  "registrar", "librarian", "dormitory_manager", "exam_manager", "test_center_admin",
];

interface UserRow {
  user_id: string;
  email: string | null;
  first_name: string | null;
  last_name: string | null;
  status: UserStatus;
  last_login_at: string | null;
  roles: AppRole[];
  role_details: { id: string; role: AppRole; faculty_id?: string; faculty_name?: string; department_name?: string; scope?: string }[];
}

export default function RectorStaffPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [facultyFilter, setFacultyFilter] = useState<string>("all");
  const [faculties, setFaculties] = useState<any[]>([]);

  const load = async () => {
    setLoading(true);
    try {
      const [{ data: profiles }, { data: roles }, { data: facs }] = await Promise.all([
        supabase.from("profiles")
          .select("user_id, email, first_name, last_name, status, last_login_at")
          .is("deleted_at", null)
          .order("created_at", { ascending: false }),
        supabase.from("user_roles")
          .select("id, user_id, role, faculty_id, faculties(name_tg), departments(name_tg), groups(name)")
          .is("revoked_at", null),
        supabase.from("faculties").select("id, name_tg").is("deleted_at", null),
      ]);

      setFaculties(facs ?? []);

      const rows: UserRow[] = (profiles ?? []).map((p) => {
        const userRoles = (roles ?? []).filter((r) => r.user_id === p.user_id);
        return {
          user_id: p.user_id,
          email: p.email,
          first_name: p.first_name,
          last_name: p.last_name,
          status: p.status as UserStatus,
          last_login_at: p.last_login_at,
          roles: userRoles.map((r) => r.role as AppRole),
          role_details: userRoles.map((r) => ({ 
            id: r.id, 
            role: r.role as AppRole,
            faculty_id: r.faculty_id,
            faculty_name: (r as any).faculties?.name_tg,
            department_name: (r as any).departments?.name_tg,
            scope: (r as any).faculties?.name_tg || (r as any).departments?.name_tg || (r as any).groups?.name
          })),
        };
      });
      setUsers(rows);
    } catch (e: any) {
      toast.error(e.message || "Хатои боргузории кормандон");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const term = search.toLowerCase();
      const name = `${u.first_name || ""} ${u.last_name || ""}`.toLowerCase();
      const matchesSearch = name.includes(term) || (u.email || "").toLowerCase().includes(term);
      const matchesRole = roleFilter === "all" || u.roles.includes(roleFilter as AppRole);
      const matchesStatus = statusFilter === "all" || u.status === statusFilter;
      const matchesFaculty = facultyFilter === "all" || u.role_details.some(rd => rd.faculty_id === facultyFilter);
      return matchesSearch && matchesRole && matchesStatus && matchesFaculty;
    });
  }, [users, search, roleFilter, statusFilter, facultyFilter]);

  const stats = useMemo(() => {
    return {
      total: filteredUsers.length,
      active: filteredUsers.filter(u => u.status === "active").length,
      teachers: filteredUsers.filter(u => u.roles.includes("teacher")).length,
      admins: filteredUsers.filter(u => ["rector", "dean", "vice_dean", "super_admin"].some(r => u.roles.includes(r as AppRole))).length
    };
  }, [filteredUsers]);

  const mainStats = [
    { label: "ҲАМАИ КАДРҲО", value: stats.total, icon: Users, color: "indigo", sub: "Global Staff" },
    { label: "ПРОФЕССОРОН", value: stats.teachers, icon: GraduationCap, color: "violet", sub: "Academic" },
    { label: "МАЪМУРИЯТ", value: stats.admins, icon: Briefcase, color: "amber", sub: "Management" },
    { label: "ҲОЛАТИ ФАЪОЛ", value: stats.active, icon: Activity, color: "emerald", sub: "Active Now" },
  ];

  return (
    <div className="premium-page animate-in fade-in duration-700">
      <div className="max-w-[1500px] mx-auto space-y-10 px-6 pb-20">

        {/* ── Header ─────────────────────────────────────────── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
           <div className="space-y-3">
              <div className="flex items-center gap-3">
                 <div className="h-1 w-10 bg-primary rounded-full" />
                 <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">Strategic Resource Management</span>
              </div>
              <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">Кадрҳо</h1>
              <div className="flex items-center gap-3 text-slate-400 font-bold text-lg">
                 <span className="px-3 py-1 bg-slate-100 rounded-lg text-slate-600 text-xs font-black uppercase tracking-widest">Global Directory</span>
                 <span className="truncate max-w-[400px]">Идоракунии умумии ҳайати донишгоҳ</span>
              </div>
           </div>

           <div className="flex items-center gap-3">
              <Button onClick={() => void load()} variant="outline" className="h-14 w-14 rounded-2xl bg-white border-slate-200 shadow-sm hover:shadow-xl transition-all">
                 <RefreshCw className={cn("h-5 w-5 text-primary", loading && "animate-spin")} />
              </Button>
           </div>
        </div>

        {/* ── Stats ──────────────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
           {mainStats.map((s, i) => (
             <PremiumCard key={s.label} className="p-6 h-48 flex flex-col justify-between group hover:shadow-2xl transition-all border-none">
                <div className="flex justify-between items-start">
                   <div className={cn(
                      "w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg transition-transform group-hover:scale-110 duration-500",
                      s.color === "blue" ? "bg-blue-50 text-blue-600 shadow-blue-100" :
                      s.color === "violet" ? "bg-violet-50 text-violet-600 shadow-violet-100" :
                      s.color === "amber" ? "bg-amber-50 text-amber-600 shadow-amber-100" :
                      s.color === "indigo" ? "bg-indigo-50 text-indigo-600 shadow-indigo-100" :
                      "bg-emerald-50 text-emerald-600 shadow-emerald-100"
                   )}>
                      <s.icon className="h-6 w-6" />
                   </div>
                   <ArrowUpRight className="h-4 w-4 text-slate-200 group-hover:text-slate-400 transition-colors" />
                </div>
                <div>
                   <h3 className="text-4xl font-black text-slate-900 leading-none">
                      {loading ? <Skeleton className="h-10 w-20" /> : s.value}
                   </h3>
                   <div className="mt-2 flex items-center justify-between">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{s.label}</span>
                      <span className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter">{s.sub}</span>
                   </div>
                </div>
             </PremiumCard>
           ))}
        </div>

        {/* ── Search & Filters ───────────────────────────────────────── */}
        <div className="flex flex-col lg:flex-row items-center gap-4 bg-white/40 p-4 rounded-[2.5rem] border border-white backdrop-blur-md shadow-sm">
          <div className="relative flex-1 group w-full">
            <Search className="absolute left-5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 group-focus-within:text-primary transition-colors" />
            <Input 
              placeholder="Ҷустуҷӯ бо ном ё почта..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-14 pl-14 pr-6 rounded-[1.5rem] bg-white border-none shadow-none font-bold text-sm placeholder:text-slate-400 transition-all focus:ring-2 focus:ring-primary/10"
            />
          </div>
          
          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
            <Select value={facultyFilter} onValueChange={setFacultyFilter}>
              <SelectTrigger className="h-14 w-full lg:w-48 rounded-[1.5rem] bg-white border-none font-bold text-xs shadow-sm">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-slate-400" />
                  <SelectValue placeholder="Факултет" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-2xl border-none shadow-2xl">
                <SelectItem value="all" className="font-bold">Ҳама факултетҳо</SelectItem>
                {faculties.map(f => (
                  <SelectItem key={f.id} value={f.id} className="font-bold">{f.name_tg}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="h-14 w-full lg:w-48 rounded-[1.5rem] bg-white border-none font-bold text-xs shadow-sm">
                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4 text-slate-400" />
                  <SelectValue placeholder="Нақш" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-2xl border-none shadow-2xl">
                <SelectItem value="all" className="font-bold">Ҳама нақшҳо</SelectItem>
                {ALL_ROLES.map(r => (
                  <SelectItem key={r} value={r} className="font-bold">{t(`roles.${r}`)}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-14 w-full lg:w-40 rounded-[1.5rem] bg-white border-none font-bold text-xs shadow-sm">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-slate-400" />
                  <SelectValue placeholder="Статус" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-2xl border-none shadow-2xl">
                <SelectItem value="all" className="font-bold">Ҳама ҳолатҳо</SelectItem>
                <SelectItem value="active" className="font-bold text-emerald-600">Фаъол</SelectItem>
                <SelectItem value="blocked" className="font-bold text-rose-600">Маҳкам</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* ── Table ────────────────────────────────────────────────── */}
        <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl shadow-slate-200/50 rounded-[2.8rem] bg-white/80 backdrop-blur-xl">
           <div className="overflow-x-auto">
              <table className="w-full">
                 <thead>
                    <tr className="bg-slate-50/50 border-b border-slate-100">
                       <th className="px-8 py-6 text-left text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Корманд</th>
                       <th className="px-8 py-6 text-left text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Нақш ва Сохтор</th>
                       <th className="px-8 py-6 text-left text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Ҳолат</th>
                       <th className="px-8 py-6 text-left text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Вуруди Охирин</th>
                       <th className="px-8 py-6 text-right text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Амал</th>
                    </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-50">
                    {loading ? (
                       Array.from({ length: 10 }).map((_, i) => (
                          <tr key={i}><td colSpan={5} className="px-8 py-6"><Skeleton className="h-12 w-full rounded-2xl" /></td></tr>
                       ))
                    ) : filteredUsers.length === 0 ? (
                       <tr><td colSpan={5} className="py-24 text-center text-slate-300 font-black uppercase text-xs tracking-widest">No staff members found</td></tr>
                    ) : (
                       filteredUsers.map((u) => (
                          <tr 
                            key={u.user_id} 
                            onClick={() => navigate(`/rector/staff/${u.user_id}`)}
                            className="group hover:bg-slate-50 transition-all duration-300 cursor-pointer"
                          >
                             <td className="px-8 py-6">
                                <div className="flex items-center gap-4">
                                   <Avatar className="h-14 w-14 rounded-2xl border-2 border-white shadow-sm ring-1 ring-slate-100 group-hover:scale-110 transition-transform duration-500">
                                      <AvatarFallback className="bg-primary/5 text-primary font-black text-sm uppercase">
                                         {initials(u.last_name, u.first_name)}
                                      </AvatarFallback>
                                   </Avatar>
                                   <div>
                                      <p className="font-black text-slate-900 group-hover:text-primary transition-colors text-base">{u.last_name} {u.first_name}</p>
                                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-0.5 flex items-center gap-2">
                                         <Mail className="h-3 w-3" /> {u.email}
                                      </p>
                                   </div>
                                </div>
                             </td>
                             <td className="px-8 py-6">
                                <div className="flex flex-wrap gap-2">
                                   {u.role_details.map((rd) => (
                                      <Badge 
                                        key={rd.id} 
                                        className="bg-violet-50 text-violet-600 border-none font-black text-[9px] tracking-widest uppercase px-3 py-1.5 flex items-center gap-1.5"
                                      >
                                         {t(`roles.${rd.role}`)}
                                         {rd.scope && (
                                           <span className="opacity-40 border-l border-violet-200 pl-1.5 text-[8px] font-black tracking-tight">{rd.scope}</span>
                                         )}
                                      </Badge>
                                   ))}
                                </div>
                             </td>
                             <td className="px-8 py-6">
                                <div className="flex items-center gap-2">
                                   <div className={cn("h-2 w-2 rounded-full", u.status === "active" ? "bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" : "bg-slate-300")} />
                                   <span className="text-xs font-black text-slate-600 uppercase tracking-widest">{u.status === "active" ? "Фаъол" : "Маҳкам"}</span>
                                </div>
                             </td>
                             <td className="px-8 py-6">
                                <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                                   <Calendar className="h-4 w-4 text-slate-200" />
                                   {u.last_login_at ? new Date(u.last_login_at).toLocaleDateString("tg-TJ") : "—"}
                                </div>
                             </td>
                             <td className="px-8 py-6 text-right">
                                <div className="flex justify-end opacity-0 group-hover:opacity-100 transition-all duration-300 translate-x-4 group-hover:translate-x-0">
                                   <div className="h-10 w-10 rounded-xl bg-primary/5 text-primary flex items-center justify-center">
                                      <ChevronRight className="h-5 w-5" />
                                   </div>
                                </div>
                             </td>
                          </tr>
                       ))
                    )}
                 </tbody>
              </table>
           </div>
           
           <div className="p-10 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                 Ҷамъ: {filteredUsers.length} нафар кормандон
              </p>
              <div className="flex gap-3">
                 <Button variant="outline" className="h-12 px-6 rounded-2xl font-black text-[10px] uppercase bg-white border-slate-200 shadow-sm">Қаблӣ</Button>
                 <Button variant="outline" className="h-12 px-6 rounded-2xl font-black text-[10px] uppercase bg-white border-slate-200 shadow-sm">Баъдӣ</Button>
              </div>
           </div>
        </PremiumCard>


      </div>
    </div>
  );
}
