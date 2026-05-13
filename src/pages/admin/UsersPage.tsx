import { useEffect, useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSearchParams } from "react-router-dom";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { 
  Trash2, ShieldPlus, Search, Users, 
  Loader2, UserCheck, UserX,
  MoreVertical, Mail, Calendar, Key,
  ShieldCheck, ArrowUpRight, Filter,
  RefreshCw, Activity, Lock, X, UserPlus,
  Copy, Check, Info
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { SmartBadge, SmartCard, SmartStatCard, useConfirm } from "@/components/smart";
import { logAudit } from "@/lib/auditLog";
import { useAuth } from "@/contexts/AuthContext";
import type { Database } from "@/integrations/supabase/types";
import { cn, initials } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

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
  role_ids: { id: string; role: AppRole; faculty_id?: string; scope?: string }[];
}

export default function UsersPage() {
  const { t } = useTranslation();
  const { user: currentUser } = useAuth();
  const { confirm, dialog } = useConfirm();
  const [searchParams] = useSearchParams();
  
  const initialRole = (searchParams.get("role") as AppRole) || "all";
  const facultySlug = searchParams.get("faculty"); // This is the CODE (e.g. FIT)

  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<UserRow | null>(null);
  const [newRole, setNewRole] = useState<AppRole>("student");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>(initialRole);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [faculties, setFaculties] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [selectedFaculty, setSelectedFaculty] = useState<string>("");
  const [selectedDept, setSelectedDept] = useState<string>("");
  const [selectedGroup, setSelectedGroup] = useState<string>("");

  // Create User State
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    email: "",
    first_name: "",
    last_name: "",
    role: "teacher" as AppRole,
    faculty_id: "",
    department_id: "",
    group_id: ""
  });
  const [createResult, setCreateResult] = useState<{ temp_password: string; email: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [{ data: profiles }, { data: roles }, { data: facs }, { data: depts }, { data: grps }] = await Promise.all([
        supabase.from("profiles")
          .select("user_id, email, first_name, last_name, status, last_login_at")
          .is("deleted_at", null)
          .order("created_at", { ascending: false }),
        supabase.from("user_roles")
          .select("id, user_id, role, faculty_id, department_id, group_id, faculties(name_tg, code), departments(name_tg), groups(name)")
          .is("revoked_at", null),
        supabase.from("faculties").select("id, code, name_tg").is("deleted_at", null).order("name_tg"),
        supabase.from("departments").select("id, name_tg, faculty_id").is("deleted_at", null).order("name_tg"),
        supabase.from("groups").select("id, name, faculty_id").is("deleted_at", null).order("name"),
      ]);

      setFaculties(facs ?? []);
      setDepartments(depts ?? []);
      setGroups(grps ?? []);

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
          role_ids: userRoles.map((r) => ({ 
            id: r.id, 
            role: r.role as AppRole,
            faculty_id: r.faculty_id,
            faculty_code: (r as any).faculties?.code,
            scope: (r as any).faculties?.name_tg || (r as any).departments?.name_tg || (r as any).groups?.name
          })),
        };
      });
      setUsers(rows);
    } catch (e: any) {
      toast.error(e.message || "Хатои боргузории корбарон");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const createUser = async () => {
    if (!createForm.email || !createForm.first_name || !createForm.last_name) {
      toast.error("Лутфан тамоми майдонҳоро пур кунед");
      return;
    }
    setIsSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-manage-user", {
        body: createForm
      });

      if (error) throw error;

      setCreateResult(data);
      toast.success("Корбар бо муваффақият сохта шуд");
      void load();
    } catch (e: any) {
      toast.error(e.message || "Хатогӣ ҳангоми сохтани корбар");
    } finally {
      setIsSubmitting(false);
    }
  };

  const copyPassword = () => {
    if (createResult) {
      void navigator.clipboard.writeText(createResult.temp_password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast.success("Парол нусхабардорӣ шуд");
    }
  };

  const grantRole = async () => {
    if (!target) return;
    // Validate required scopes
    if ((newRole === "dean" || newRole === "vice_dean") && !selectedFaculty) {
      toast.error("Барои деканат факултетро интихоб кунед");
      return;
    }
    if (newRole === "curator" && !selectedGroup) {
      toast.error("Барои куратор гурӯҳро интихоб кунед");
      return;
    }
    if (target.role_ids.some(r => r.role === newRole &&
        (r as any).faculty_id === (selectedFaculty || null))) {
      toast.error("Ин нақш аллакай таъин шудааст");
      return;
    }

    setIsSubmitting(true);
    try {
      const { data, error } = await supabase.from("user_roles").insert({
        user_id: target.user_id,
        role: newRole,
        faculty_id: selectedFaculty || null,
        department_id: selectedDept || null,
        group_id: selectedGroup || null,
        granted_by: currentUser?.id,
      }).select("id").single();
      if (error) throw error;
      
      await logAudit({
        action: "role.granted",
        resource_type: "user_roles",
        resource_id: data?.id,
        details: { 
          target_user: target.user_id, 
          role: newRole,
          faculty: selectedFaculty,
          dept: selectedDept,
          group: selectedGroup
        },
        user_id: currentUser?.id,
      });

      toast.success("Нақш бо муваффақият таъин шуд");
      setOpen(false);
      setSelectedFaculty("");
      setSelectedDept("");
      setSelectedGroup("");
      void load();
    } catch (e: any) {
      const msg = e?.message || "";
      if (msg.includes("row-level security") || msg.includes("permission")) {
        toast.error("Шумо ҳуқуқи таъини нақшҳоро надоред (танҳо Super Admin)");
      } else if (msg.includes("duplicate") || msg.includes("unique")) {
        toast.error("Ин нақш аллакай мавҷуд аст");
      } else {
        toast.error(msg || "Хатогӣ ҳангоми таъини нақш");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const revokeRole = async (id: string, role: AppRole, user_id: string) => {
    if (!(await confirm({
      title: "Нақшро бекор кардан?",
      description: `Нақши "${t(`roles.${role}`)}" аз ин корбар хориҷ мешавад.`,
      destructive: true,
    }))) return;

    try {
      const { error } = await supabase.from("user_roles")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", id);
      
      if (error) throw error;

      await logAudit({
        action: "role.revoked",
        resource_type: "user_roles",
        resource_id: id,
        details: { role, target_user: user_id },
        user_id: currentUser?.id,
      });

      toast.success("Нақш бекор карда шуд");
      void load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const toggleUserStatus = async (u: UserRow) => {
    const isBlocking = u.status === "active";
    if (!(await confirm({
      title: isBlocking ? "Корбарро маҳкам кардан?" : "Корбарро фаъол кардан?",
      description: isBlocking 
        ? "Пас аз маҳкам кардан корбар наметавонад ба система ворид шавад." 
        : "Корбар дубора ба система дастрасӣ пайдо мекунад.",
      destructive: isBlocking,
    }))) return;

    try {
      const newStatus: UserStatus = isBlocking ? "blocked" : "active";
      const { error } = await supabase.from("profiles")
        .update({ status: newStatus })
        .eq("user_id", u.user_id);
      
      if (error) throw error;

      await logAudit({
        action: isBlocking ? "user.blocked" : "user.activated",
        resource_type: "profiles",
        resource_id: u.user_id,
        details: { old_status: u.status, new_status: newStatus },
        user_id: currentUser?.id,
      });

      toast.success(isBlocking ? "Корбар маҳкам шуд" : "Корбар фаъол шуд");
      void load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const forcePasswordChange = async (user_id: string) => {
    if (!(await confirm({
      title: "Маҷбур кардани ивази парол?",
      description: "Дар воридшавии навбатӣ аз корбар ивази парол талаб карда мешавад.",
    }))) return;

    try {
      const { error } = await supabase.from("profiles")
        .update({ must_change_password: true })
        .eq("user_id", user_id);
      
      if (error) throw error;
      toast.success("Танзимот сабт шуд");
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const term = search.toLowerCase();
      const name = `${u.first_name || ""} ${u.last_name || ""}`.toLowerCase();
      const matchesSearch = name.includes(term) || (u.email || "").toLowerCase().includes(term);
      const matchesRole = roleFilter === "all" || u.roles.includes(roleFilter as AppRole);
      const matchesStatus = statusFilter === "all" || u.status === statusFilter;
      
      // Faculty Specific Filter from URL (using SLUG/CODE)
      const matchesFaculty = !facultySlug || u.role_ids.some(r => (r as any).faculty_code === facultySlug);

      return matchesSearch && matchesRole && matchesStatus && matchesFaculty;
    });
  }, [users, search, roleFilter, statusFilter, facultySlug]);

  const activeFacultyName = useMemo(() => {
    if (!facultySlug) return null;
    return faculties.find(f => f.code === facultySlug)?.name_tg;
  }, [faculties, facultySlug]);

  const stats = useMemo(() => {
    return {
      total: filteredUsers.length,
      active: filteredUsers.filter(u => u.status === "active").length,
      blocked: filteredUsers.filter(u => u.status === "blocked").length,
      admins: filteredUsers.filter(u => u.roles.includes("super_admin")).length
    };
  }, [filteredUsers]);

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      {dialog}
      <div className="max-w-[1600px] mx-auto space-y-8 px-6 pb-12">
        
        {/* ── Header & Stats ─────────────────────────────────────────── */}
        <div className="flex flex-col gap-6 mb-12">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center border border-primary/20 shadow-inner">
                <Users className="h-8 w-8 text-primary animate-pulse" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-3xl font-black tracking-tight text-slate-900">Корбарон</h1>
                  {activeFacultyName && (
                    <SmartBadge variant="indigo" className="px-3 py-1 text-[10px] font-black uppercase tracking-widest">{activeFacultyName}</SmartBadge>
                  )}
                </div>
                <p className="text-sm font-bold text-muted-foreground uppercase tracking-widest">Идоракунии умумии система</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Button 
                onClick={() => {
                  setCreateResult(null);
                  setCreateForm({ email: "", first_name: "", last_name: "", role: "teacher", faculty_id: "", department_id: "", group_id: "" });
                  setCreateOpen(true);
                }}
                className="h-12 px-6 rounded-2xl premium-shadow gap-2 font-black text-xs uppercase tracking-widest"
              >
                <UserPlus className="h-4.5 w-4.5" />
                Корбари нав
              </Button>
              <Button 
                onClick={() => void load()} 
                variant="outline" 
                className="h-12 w-12 rounded-2xl border-slate-200 hover:bg-white hover:shadow-xl transition-all"
              >
                <RefreshCw className={cn("h-4 w-4 text-primary", loading && "animate-spin")} />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { label: "Корбарони Фаъол", value: stats.active, icon: UserCheck, color: "emerald" },
              { label: "Маҳкамшуда", value: stats.blocked, icon: UserX, color: "rose" },
              { label: "Администраторҳо", value: stats.admins, icon: ShieldCheck, color: "amber" },
              { label: "Ҷамъи кулл", value: stats.total, icon: Users, color: "indigo" },
            ].map((s, i) => (
              <SmartStatCard
                key={i}
                label={s.label}
                value={s.value}
                icon={s.icon}
                tone={s.color as any}
                className="hover:scale-[1.02] transition-transform cursor-default"
              />
            ))}
          </div>
        </div>

        {/* ── Search & Filters ───────────────────────────────────────── */}
        <div className="flex flex-col lg:flex-row items-center gap-4 mb-8 bg-white/40 p-4 rounded-[2.5rem] border border-white backdrop-blur-md">
          <div className="relative flex-1 group w-full">
            <Search className="absolute left-5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 group-focus-within:text-primary transition-colors" />
            <Input 
              placeholder="Ҷустуҷӯ бо ном, насаб ё почта..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-14 pl-14 pr-6 rounded-[1.5rem] bg-white border-slate-100 focus:border-primary shadow-sm font-bold text-sm placeholder:text-slate-400 transition-all"
            />
          </div>
          
          <div className="flex items-center gap-3 w-full lg:w-auto">
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="h-14 w-full lg:w-48 rounded-[1.5rem] bg-white border-slate-100 font-bold text-xs shadow-sm">
                <div className="flex items-center gap-2">
                  <Filter className="h-3.5 w-3.5 text-slate-400" />
                  <SelectValue placeholder="Нақш" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-2xl border-slate-100 shadow-2xl">
                <SelectItem value="all" className="font-bold">Ҳама нақшҳо</SelectItem>
                {ALL_ROLES.map(r => (
                  <SelectItem key={r} value={r} className="font-bold">{t(`roles.${r}`)}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-14 w-full lg:w-48 rounded-[1.5rem] bg-white border-slate-100 font-bold text-xs shadow-sm">
                <div className="flex items-center gap-2">
                  <Activity className="h-3.5 w-3.5 text-slate-400" />
                  <SelectValue placeholder="Статус" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-2xl border-slate-100 shadow-2xl">
                <SelectItem value="all" className="font-bold">Ҳама статусҳо</SelectItem>
                <SelectItem value="active" className="font-bold text-emerald-600">Фаъол</SelectItem>
                <SelectItem value="blocked" className="font-bold text-rose-600">Маҳкам</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* ── Users Table ────────────────────────────────────────────── */}
        <SmartCard className="border-none shadow-2xl shadow-slate-200/50 rounded-[2.5rem] overflow-hidden bg-white/80 backdrop-blur-xl">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50">
                  <th className="text-left pl-8 py-6 text-[10px] font-black uppercase tracking-widest text-slate-400">Корбар</th>
                  <th className="text-left py-6 text-[10px] font-black uppercase tracking-widest text-slate-400">Нақшҳо</th>
                  <th className="text-left py-6 text-[10px] font-black uppercase tracking-widest text-slate-400">Статус</th>
                  <th className="text-left py-6 text-[10px] font-black uppercase tracking-widest text-slate-400">Вуруди охирин</th>
                  <th className="text-right pr-8 py-6 text-[10px] font-black uppercase tracking-widest text-slate-400">Амалҳо</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      <td className="pl-8 py-6"><Skeleton className="h-12 w-48 rounded-2xl" /></td>
                      <td className="py-6"><Skeleton className="h-8 w-32 rounded-xl" /></td>
                      <td className="py-6"><Skeleton className="h-8 w-20 rounded-xl" /></td>
                      <td className="py-6"><Skeleton className="h-8 w-24 rounded-xl" /></td>
                      <td className="pr-8 py-6 text-right"><Skeleton className="h-10 w-10 ml-auto rounded-xl" /></td>
                    </tr>
                  ))
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-20 text-center">
                      <div className="flex flex-col items-center gap-4">
                        <div className="w-20 h-20 rounded-full bg-slate-50 flex items-center justify-center">
                          <Users className="h-10 w-10 text-slate-200" />
                        </div>
                        <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">Корбар ёфт нашуд</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => (
                    <tr key={u.user_id} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="pl-8 py-4">
                        <div className="flex items-center gap-4">
                          <Avatar className="h-12 w-12 rounded-2xl border-2 border-white shadow-sm ring-1 ring-slate-100 group-hover:scale-110 transition-transform">
                            <AvatarFallback className="bg-primary/5 text-primary font-black text-xs">
                              {initials(u.last_name, u.first_name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex flex-col">
                            <span className="font-black text-slate-900 leading-tight">
                              {u.last_name} {u.first_name}
                            </span>
                            <span className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
                              <Mail className="h-3 w-3" /> {u.email}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-4">
                        <div className="flex flex-wrap gap-2">
                          {u.role_ids.map((r) => (
                            <SmartBadge 
                              key={r.id} 
                              variant="neutral" 
                              className="group/badge pr-1 bg-slate-100 text-slate-600 border-none font-bold"
                            >
                              {t(`roles.${r.role}`)}
                              {r.scope && (
                                <span className="ml-1 opacity-60 text-[9px] font-black border-l border-slate-300 pl-1 uppercase tracking-tighter">
                                  {r.scope}
                                </span>
                              )}
                              <button 
                                onClick={() => revokeRole(r.id, r.role, u.user_id)}
                                className="ml-1 p-0.5 rounded-md hover:bg-rose-100 hover:text-rose-600 transition-colors opacity-0 group-hover/badge:opacity-100"
                              >
                                <X className="h-2.5 w-2.5" />
                              </button>
                            </SmartBadge>
                          ))}
                        </div>
                      </td>
                      <td className="py-4">
                        <button onClick={() => toggleUserStatus(u)}>
                          <SmartBadge variant={u.status === "active" ? "success" : "danger"} className="cursor-pointer hover:scale-105 transition-transform font-black uppercase text-[10px] tracking-widest px-3">
                            {u.status === "active" ? <UserCheck className="h-3 w-3 mr-1.5" /> : <UserX className="h-3 w-3 mr-1.5" />}
                            {u.status === "active" ? "Фаъол" : "Маҳкам"}
                          </SmartBadge>
                        </button>
                      </td>
                      <td className="py-4">
                        <div className="flex items-center gap-2 text-[11px] font-black text-slate-500 uppercase tracking-tighter">
                          <Calendar className="h-3.5 w-3.5 text-slate-300" />
                          {u.last_login_at ? new Date(u.last_login_at).toLocaleDateString("tg-TJ") : "Ҳеҷ гоҳ"}
                        </div>
                      </td>
                      <td className="text-right pr-8 py-4">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-10 w-10 rounded-2xl hover:bg-white hover:shadow-lg border-transparent hover:border-slate-100 transition-all group-hover:border-slate-100">
                              <MoreVertical className="h-4 w-4 text-slate-400" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-64 rounded-[1.5rem] border-slate-100 shadow-2xl p-2 bg-white/95 backdrop-blur-xl">
                            <DropdownMenuLabel className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-4 py-3">Идоракунӣ</DropdownMenuLabel>
                            <DropdownMenuItem onClick={() => { setTarget(u); setOpen(true); }} className="rounded-xl font-bold gap-3 px-4 py-3 cursor-pointer hover:bg-primary/5 hover:text-primary transition-colors">
                              <ShieldPlus className="h-4.5 w-4.5" /> Таъини нақш
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => toggleUserStatus(u)} className="rounded-xl font-bold gap-3 px-4 py-3 cursor-pointer transition-colors">
                              {u.status === "active" ? <Lock className="h-4.5 w-4.5 text-rose-500" /> : <UserCheck className="h-4.5 w-4.5 text-emerald-500" />}
                              {u.status === "active" ? "Маҳкам кардан" : "Фаъол кардан"}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator className="bg-slate-50 mx-2 my-2" />
                            <DropdownMenuItem onClick={() => forcePasswordChange(u.user_id)} className="rounded-xl font-bold gap-3 px-4 py-3 cursor-pointer text-amber-600 hover:bg-amber-50">
                              <Key className="h-4.5 w-4.5" /> Маҷбур кардани ивази парол
                            </DropdownMenuItem>
                            <DropdownMenuItem className="rounded-xl font-bold gap-3 px-4 py-3 cursor-pointer text-rose-600 hover:bg-rose-50">
                              <Trash2 className="h-4.5 w-4.5" /> Хориҷ кардан аз система
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </SmartCard>
      </div>

      {/* ── Role Assignment Dialog ─────────────────────────────────── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md p-0 overflow-hidden border-none bg-white/90 backdrop-blur-2xl rounded-[3rem] shadow-2xl">
          <div className="p-10 bg-slate-50/50 border-b border-slate-100 flex flex-col items-center text-center gap-4">
             <div className="w-20 h-20 rounded-3xl bg-primary text-white flex items-center justify-center shadow-2xl shadow-primary/30 transform -rotate-6">
                <ShieldCheck className="h-10 w-10" />
             </div>
             <div>
                <DialogTitle className="text-2xl font-black text-slate-900">Таъини нақши нав</DialogTitle>
                <p className="text-[10px] text-slate-400 font-black uppercase tracking-[0.2em] mt-2">Барои {target?.first_name} {target?.last_name}</p>
             </div>
          </div>
          
          <div className="p-10 space-y-8">
            <div className="space-y-3">
              <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Интихоби нақш</Label>
              <Select value={newRole} onValueChange={(v) => { setNewRole(v as AppRole); setSelectedFaculty(""); setSelectedDept(""); setSelectedGroup(""); }}>
                <SelectTrigger className="h-16 rounded-3xl bg-white border-slate-100 font-black text-slate-700 shadow-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-3xl border-slate-100 shadow-2xl p-2">
                  {ALL_ROLES.map((r) => (
                    <SelectItem key={r} value={r} className="rounded-2xl font-bold py-4 text-sm">{t(`roles.${r}`)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* ── Dynamic Scopes ────────────────────────────────────── */}
            {(newRole === "dean" || newRole === "vice_dean" || newRole === "head_of_department" || newRole === "teacher" || newRole === "registrar") && (
              <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Факултет {(newRole === "dean" || newRole === "vice_dean") && "*"}</Label>
                <Select value={selectedFaculty} onValueChange={(v) => { setSelectedFaculty(v); setSelectedDept(""); }}>
                  <SelectTrigger className="h-16 rounded-3xl bg-white border-slate-100 font-black text-slate-700 shadow-sm">
                    <SelectValue placeholder="Интихоби факултет" />
                  </SelectTrigger>
                  <SelectContent className="rounded-3xl border-slate-100 shadow-2xl p-2">
                    {faculties.map(f => <SelectItem key={f.id} value={f.id} className="rounded-2xl font-bold py-4">{f.name_tg}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}

            {(newRole === "head_of_department" || newRole === "teacher") && (
              <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Кафедра</Label>
                <Select value={selectedDept} onValueChange={setSelectedDept}>
                  <SelectTrigger className="h-16 rounded-3xl bg-white border-slate-100 font-black text-slate-700 shadow-sm">
                    <SelectValue placeholder={selectedFaculty ? "Интихоби кафедра" : "Аввал факултетро интихоб кунед"} />
                  </SelectTrigger>
                  <SelectContent className="rounded-3xl border-slate-100 shadow-2xl p-2">
                    {departments
                      .filter(d => !selectedFaculty || d.faculty_id === selectedFaculty)
                      .map(d => <SelectItem key={d.id} value={d.id} className="rounded-2xl font-bold py-4">{d.name_tg}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}

            {(newRole === "curator") && (
              <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Гурӯҳ *</Label>
                <Select value={selectedGroup} onValueChange={setSelectedGroup}>
                  <SelectTrigger className="h-16 rounded-3xl bg-white border-slate-100 font-black text-slate-700 shadow-sm">
                    <SelectValue placeholder="Интихоби гурӯҳ" />
                  </SelectTrigger>
                  <SelectContent className="rounded-3xl border-slate-100 shadow-2xl p-2">
                    {groups.map(g => <SelectItem key={g.id} value={g.id} className="rounded-2xl font-bold py-4">{g.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <DialogFooter className="p-10 bg-slate-50/50 border-t border-slate-100 gap-4">
             <Button variant="ghost" onClick={() => setOpen(false)} className="h-16 px-8 rounded-3xl font-black text-xs uppercase tracking-widest text-slate-400">
                Бекор
             </Button>
             <Button onClick={grantRole} disabled={isSubmitting} className="h-16 px-10 rounded-3xl premium-shadow font-black text-xs uppercase tracking-widest gap-3 bg-primary text-white hover:bg-primary/90 flex-1">
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldPlus className="h-5 w-5" />}
                Тасдиқ ва таъин
             </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Create User Dialog ────────────────────────────────────── */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-xl p-0 overflow-hidden border-none bg-white/90 backdrop-blur-2xl rounded-[3rem] shadow-2xl">
          {!createResult ? (
            <>
              <div className="p-10 bg-primary/5 border-b border-primary/10 flex flex-col items-center text-center gap-4">
                <div className="w-20 h-20 rounded-3xl bg-primary text-white flex items-center justify-center shadow-2xl shadow-primary/30 transform -rotate-6">
                  <UserPlus className="h-10 w-10" />
                </div>
                <div>
                  <DialogTitle className="text-2xl font-black text-slate-900">Сохтани корбари нав</DialogTitle>
                  <p className="text-[10px] text-slate-400 font-black uppercase tracking-[0.2em] mt-2">Бақайдгирии маъмурии корманд ё донишҷӯ</p>
                </div>
              </div>
              
              <div className="p-10 space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Насаб *</Label>
                    <Input 
                      placeholder="Мисоли: Раҳимов" 
                      value={createForm.last_name}
                      onChange={(e) => setCreateForm({ ...createForm, last_name: e.target.value })}
                      className="h-14 rounded-2xl bg-white border-slate-100 font-bold"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Ном *</Label>
                    <Input 
                      placeholder="Мисоли: Аҳмад" 
                      value={createForm.first_name}
                      onChange={(e) => setCreateForm({ ...createForm, first_name: e.target.value })}
                      className="h-14 rounded-2xl bg-white border-slate-100 font-bold"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Почтаи электронӣ *</Label>
                  <Input 
                    type="email"
                    placeholder="example@smartums.tj" 
                    value={createForm.email}
                    onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                    className="h-14 rounded-2xl bg-white border-slate-100 font-bold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Нақш *</Label>
                    <Select value={createForm.role} onValueChange={(v) => setCreateForm({ ...createForm, role: v as AppRole })}>
                      <SelectTrigger className="h-14 rounded-2xl bg-white border-slate-100 font-bold">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-2xl">
                        {ALL_ROLES.map(r => (
                          <SelectItem key={r} value={r} className="font-bold">{t(`roles.${r}`)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Contextual Selectors based on role */}
                  {(createForm.role === "dean" || createForm.role === "vice_dean" || createForm.role === "teacher" || createForm.role === "head_of_department") && (
                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Факултет</Label>
                      <Select value={createForm.faculty_id} onValueChange={(v) => setCreateForm({ ...createForm, faculty_id: v })}>
                        <SelectTrigger className="h-14 rounded-2xl bg-white border-slate-100 font-bold">
                          <SelectValue placeholder="Интихоби факултет" />
                        </SelectTrigger>
                        <SelectContent className="rounded-2xl">
                          {faculties.map(f => <SelectItem key={f.id} value={f.id} className="font-bold">{f.name_tg}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>

                {(createForm.role === "head_of_department" || createForm.role === "teacher") && (
                  <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
                    <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Кафедра</Label>
                    <Select value={createForm.department_id} onValueChange={(v) => setCreateForm({ ...createForm, department_id: v })}>
                      <SelectTrigger className="h-14 rounded-2xl bg-white border-slate-100 font-bold">
                        <SelectValue placeholder={createForm.faculty_id ? "Интихоби кафедра" : "Аввал факултетро интихоб кунед"} />
                      </SelectTrigger>
                      <SelectContent className="rounded-2xl">
                        {departments
                          .filter(d => !createForm.faculty_id || d.faculty_id === createForm.faculty_id)
                          .map(d => (
                            <SelectItem key={d.id} value={d.id} className="font-bold">{d.name_tg}</SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {createForm.role === "curator" && (
                  <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
                    <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Гурӯҳ</Label>
                    <Select value={createForm.group_id} onValueChange={(v) => setCreateForm({ ...createForm, group_id: v })}>
                      <SelectTrigger className="h-14 rounded-2xl bg-white border-slate-100 font-bold">
                        <SelectValue placeholder="Интихоби гурӯҳ" />
                      </SelectTrigger>
                      <SelectContent className="rounded-2xl">
                        {groups.map(g => <SelectItem key={g.id} value={g.id} className="font-bold">{g.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              <DialogFooter className="p-10 bg-slate-50/50 border-t border-slate-100 gap-4">
                <Button variant="ghost" onClick={() => setCreateOpen(false)} className="h-16 px-8 rounded-3xl font-black text-xs uppercase tracking-widest text-slate-400">
                  Бекор
                </Button>
                <Button onClick={createUser} disabled={isSubmitting} className="h-16 px-10 rounded-3xl premium-shadow font-black text-xs uppercase tracking-widest gap-3 bg-primary text-white hover:bg-primary/90 flex-1">
                  {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-5 w-5" />}
                  Сохтан ва сабт
                </Button>
              </DialogFooter>
            </>
          ) : (
            <div className="p-12 text-center space-y-8 animate-in zoom-in-95 duration-500">
              <div className="w-24 h-24 rounded-full bg-emerald-500 text-white flex items-center justify-center mx-auto shadow-2xl shadow-emerald-500/30">
                <ShieldCheck className="h-12 w-12" />
              </div>
              <div>
                <h2 className="text-3xl font-black text-slate-900">Корбар сохта шуд!</h2>
                <p className="text-sm text-muted-foreground mt-2">Маълумоти зеринро ба корбар фиристед:</p>
              </div>

              <div className="bg-slate-50 rounded-[2rem] p-8 border border-slate-100 space-y-6">
                <div className="flex flex-col items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Логин / Email</span>
                  <p className="text-xl font-black text-slate-900">{createResult.email}</p>
                </div>
                
                <div className="h-px bg-slate-200 w-full" />

                <div className="flex flex-col items-center gap-3">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Пароли муваққатӣ</span>
                  <div className="flex items-center gap-3 bg-white px-6 py-4 rounded-2xl border border-primary/20 shadow-inner">
                    <code className="text-2xl font-black text-primary tracking-wider">{createResult.temp_password}</code>
                    <Button variant="ghost" size="icon" onClick={copyPassword} className="h-10 w-10 text-primary hover:bg-primary/5">
                      {copied ? <Check className="h-5 w-5 text-emerald-500" /> : <Copy className="h-5 w-5" />}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 p-4 bg-amber-50 rounded-2xl border border-amber-100 text-left">
                <Info className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                <p className="text-[11px] text-amber-700 font-medium leading-relaxed">
                  Диққат! Ин парол танҳо як бор нишон дода мешавад. Лутфан онро нусхабардорӣ кунед ва ба корбар фиристед. Корбар ҳангоми воридшавии аввал бояд онро иваз кунад.
                </p>
              </div>

              <Button onClick={() => setCreateOpen(false)} className="w-full h-16 rounded-3xl font-black uppercase tracking-widest bg-slate-900 text-white hover:bg-slate-800">
                Фаҳмо, баргаштан
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
