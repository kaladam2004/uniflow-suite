import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartBadge } from "@/components/smart";
import { 
  Users, Mail, MapPin, Search, Filter, 
  ShieldCheck, ChevronRight, User, ArrowUpRight,
  GraduationCap, BookOpen, UserCheck, Activity
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useNavigate, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";

interface TeacherRow {
  userId: string;
  fullName: string;
  role: string;
  departmentName: string | null;
  email: string | null;
  avatarUrl?: string | null;
}

const ROLE_LABEL: Record<string, { label: string; tone: "success" | "info" | "warn" | "violet" | "neutral" }> = {
  dean: { label: "Декан", tone: "violet" },
  vice_dean: { label: "Муовини декан", tone: "info" },
  head_of_department: { label: "Мудири кафедра", tone: "warn" },
  teacher: { label: "Омӯзгор", tone: "success" },
  curator: { label: "Куратор", tone: "neutral" },
};

export default function ViceDeanTeachersPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const base = pathname.split("/")[1]; 
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "vice_dean" || r.role === "dean")?.faculty_id;
  
  const [search, setSearch] = useState("");

  const { data: teachers = [], isLoading } = useQuery({
    queryKey: ["vd-faculty-teachers-premium", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data: rolesData, error: rolesError } = await supabase
        .from("user_roles")
        .select("user_id, role, department_id")
        .eq("faculty_id", facultyId!)
        .in("role", ["teacher", "head_of_department", "vice_dean", "dean", "curator"])
        .is("revoked_at", null)
        .limit(500);

      if (rolesError) throw rolesError;
      if (!rolesData || rolesData.length === 0) return [];

      const userIds = rolesData.map((r) => r.user_id);
      const depIds = rolesData.map((r) => r.department_id).filter(Boolean) as string[];

      const [{ data: profs }, { data: deps }] = await Promise.all([
        supabase.from("profiles").select("user_id, first_name, last_name, email, avatar_url").in("user_id", userIds),
        depIds.length > 0 
          ? supabase.from("departments").select("id, name_tg").in("id", depIds)
          : Promise.resolve({ data: [] }),
      ]);

      const pMap = new Map((profs ?? []).map((p: any) => [p.user_id, p]));
      const dMap = new Map((deps ?? []).map((d: any) => [d.id, d.name_tg]));

      return rolesData.map((r: any) => {
        const p = pMap.get(r.user_id);
        return {
          userId: r.user_id,
          fullName: [p?.last_name, p?.first_name].filter(Boolean).join(" ") || "—",
          role: r.role,
          departmentName: dMap.get(r.department_id) ?? null,
          email: p?.email ?? null,
          avatarUrl: p?.avatar_url ?? null,
        };
      });
    },
  });

  const filtered = useMemo(() => {
    const s = search.toLowerCase().trim();
    if (!s) return teachers;
    return teachers.filter(r => 
      r.fullName.toLowerCase().includes(s) || 
      (r.departmentName ?? "").toLowerCase().includes(s)
    );
  }, [teachers, search]);

  const stats = useMemo(() => {
    return {
      total: teachers.length,
      teachers: teachers.filter(t => t.role === "teacher").length,
      heads: teachers.filter(t => t.role === "head_of_department").length,
      admins: teachers.filter(t => t.role === "dean" || t.role === "vice_dean").length,
    };
  }, [teachers]);

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <ShieldCheck className="h-3 w-3 mr-1" />
              Ҳайати академӣ
            </div>
            <h1 className="premium-h1">Омӯзгорони факултет</h1>
            <p className="premium-subtitle">Мониторинги ҳайати таълимӣ ва илмии кафедраҳои факултет.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/60 backdrop-blur-xl p-2 rounded-2xl border border-white/40 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Ҷустуҷӯи омӯзгор..."
                className="h-10 pl-10 w-[240px] bg-white/80 border-none focus-visible:ring-1 focus-visible:ring-primary/20 transition-all rounded-xl"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="h-6 w-px bg-slate-200 mx-1" />
            <Button variant="ghost" className="h-10 px-4 rounded-xl font-black text-[10px] uppercase tracking-widest text-slate-500 hover:bg-white/80 gap-2">
               <Filter className="h-3.5 w-3.5 text-indigo-600" />
               Филтр
            </Button>
          </div>
        </div>

        {/* ── Stats Grid ───────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
           {[
             { label: "Ҳайат", value: stats.total, icon: Users, color: "indigo", sub: "Ҳамаи нақшҳо" },
             { label: "Омӯзгорон", value: stats.teachers, icon: BookOpen, color: "emerald", sub: "Таълимдиҳандагон" },
             { label: "Мудирон", value: stats.heads, icon: UserCheck, color: "violet", sub: "Роҳбарони кафедра" },
             { label: "Маъмурият", value: stats.admins, icon: Activity, color: "rose", sub: "Роҳбарияти факултет" },
           ].map((s) => (
             <div key={s.label} className="premium-card p-5 group hover:shadow-xl transition-all relative overflow-hidden">
                <div className={cn(
                  "absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity",
                  s.color === "indigo" ? "text-indigo-600" :
                  s.color === "emerald" ? "text-emerald-500" :
                  s.color === "violet" ? "text-violet-500" :
                  "text-rose-500"
                )}>
                   <s.icon className="h-16 w-16" />
                </div>
                <div className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg mb-3 shrink-0",
                  s.color === "indigo" ? "bg-indigo-600 shadow-indigo-600/20" :
                  s.color === "emerald" ? "bg-emerald-50 shadow-emerald-500/20" :
                  s.color === "violet" ? "bg-violet-500 shadow-violet-500/20" :
                  "bg-rose-500 shadow-rose-500/20"
                )}>
                  <s.icon className="h-5 w-5" />
                </div>
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{s.label}</p>
                <p className="text-2xl font-black mt-1 leading-none">{isLoading ? "—" : s.value}</p>
                <p className="text-[9px] font-bold text-muted-foreground mt-2 uppercase tracking-tight">{s.sub}</p>
             </div>
           ))}
        </div>

        {/* ── Teachers Grid ─────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
           {isLoading ? (
              Array.from({ length: 9 }).map((_, i) => (
                 <div key={i} className="premium-card p-6 space-y-4">
                    <div className="flex items-center gap-4">
                       <Skeleton className="h-14 w-14 rounded-2xl" />
                       <div className="space-y-2">
                          <Skeleton className="h-4 w-32" />
                          <Skeleton className="h-3 w-20" />
                       </div>
                    </div>
                    <Skeleton className="h-8 w-full rounded-xl" />
                 </div>
              ))
           ) : filtered.length === 0 ? (
              <div className="col-span-full py-24 text-center">
                 <Users className="h-12 w-12 text-slate-100 mx-auto mb-4" />
                 <p className="text-muted-foreground italic text-sm">Омӯзгорон ёфт нашуданд</p>
              </div>
           ) : (
              filtered.map((r) => {
                 const role = ROLE_LABEL[r.role] ?? { label: r.role, tone: "neutral" };
                 return (
                    <div 
                      key={`${r.userId}-${r.role}`} 
                      onClick={() => navigate(`/${base}/teachers/${r.userId}`)}
                      className="premium-card p-6 group hover:border-indigo-600/30 transition-all hover:shadow-2xl hover:-translate-y-1 relative overflow-hidden cursor-pointer"
                    >
                       <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                          <ShieldCheck className="h-16 w-16 text-indigo-600" />
                       </div>

                       <div className="flex items-start gap-4 mb-5 relative z-10">
                          <Avatar className="h-16 w-16 rounded-[22px] ring-2 ring-white shadow-xl group-hover:ring-indigo-600/10 transition-all">
                             {r.avatarUrl && <AvatarImage src={r.avatarUrl} className="object-cover" />}
                             <AvatarFallback className="bg-indigo-600/5 text-indigo-600 text-sm font-black">
                                {initials(r.fullName.split(" ")[1], r.fullName.split(" ")[0])}
                             </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                             <h4 className="font-black text-slate-900 text-[15px] leading-tight group-hover:text-indigo-600 transition-colors truncate mb-2">
                                {r.fullName}
                             </h4>
                             <SmartBadge variant={role.tone} className="text-[9px] px-2.5 py-0.5 font-black uppercase tracking-widest">
                                {role.label}
                             </SmartBadge>
                          </div>
                       </div>

                       <div className="space-y-3 relative z-10">
                          <div className="flex items-center gap-3 text-[11px] text-slate-600 font-bold">
                             <div className="w-8 h-8 rounded-xl bg-slate-50 flex items-center justify-center border border-slate-100 group-hover:bg-indigo-600/5 transition-colors">
                                <MapPin className="h-3.5 w-3.5 text-slate-400 group-hover:text-indigo-600 transition-colors" />
                             </div>
                             <span className="truncate">{r.departmentName ?? "Кафедраи номаълум"}</span>
                          </div>
                          <div className="flex items-center gap-3 text-[11px] text-slate-600 font-bold">
                             <div className="w-8 h-8 rounded-xl bg-slate-50 flex items-center justify-center border border-slate-100 group-hover:bg-indigo-600/5 transition-colors">
                                <Mail className="h-3.5 w-3.5 text-slate-400 group-hover:text-indigo-600 transition-colors" />
                             </div>
                             <span className="truncate">{r.email ?? "Email мавҷуд нест"}</span>
                          </div>
                       </div>

                       <div className="mt-6 pt-5 border-t border-slate-50 flex items-center justify-between">
                          <span className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-300 group-hover:text-indigo-600/50 transition-colors">Profile Details</span>
                          <div className="w-10 h-10 rounded-[14px] bg-slate-50 flex items-center justify-center group-hover:bg-indigo-600 text-slate-400 group-hover:text-white transition-all shadow-sm">
                             <ArrowUpRight className="h-5 w-5" />
                          </div>
                       </div>
                    </div>
                 )
              })
           )}
        </div>
      </div>
    </div>
  );
}
