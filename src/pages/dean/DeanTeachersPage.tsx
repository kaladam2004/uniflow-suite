import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartBadge } from "@/components/smart";
import { 
  Users, 
  Mail, 
  MapPin, 
  Search, 
  Filter, 
  ShieldCheck, 
  ChevronRight, 
  User 
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { useNavigate, useLocation } from "react-router-dom";

interface Row {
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

export default function DeanTeachersPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const base = pathname.split("/")[1]; // 'dean' or 'vice-dean'
  
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!facultyId) return;
    (async () => {
      try {
        setLoading(true);
        const { data: rolesData } = await supabase
          .from("user_roles")
          .select("user_id, role, department_id")
          .eq("faculty_id", facultyId)
          .in("role", ["teacher", "head_of_department", "vice_dean", "dean", "curator"])
          .is("revoked_at", null)
          .limit(300);

        if (!rolesData || rolesData.length === 0) {
          setRows([]);
          return;
        }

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

        setRows(
          rolesData.map((r: any) => {
            const p = pMap.get(r.user_id);
            return {
              userId: r.user_id,
              fullName: [p?.last_name, p?.first_name].filter(Boolean).join(" ") || "—",
              role: r.role,
              departmentName: dMap.get(r.department_id) ?? null,
              email: p?.email ?? null,
              avatarUrl: p?.avatar_url ?? null,
            };
          })
        );
      } catch (error) {
        console.error("DeanTeachers error:", error);
      } finally {
        setLoading(false);
      }
    })();
  }, [facultyId]);

  const filtered = rows.filter(r => 
    r.fullName.toLowerCase().includes(search.toLowerCase()) || 
    r.departmentName?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <ShieldCheck className="h-3 w-3 mr-1" />
              Ҳайати профессорону омӯзгорон
            </div>
            <h1 className="premium-h1">Кадрҳои факултет</h1>
            <p className="premium-subtitle">Назорати ҳайати таълимӣ, маъмурият ва роҳбарияти кафедраҳо.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Ҷустуҷӯи омӯзгор ё кафедра..."
                className="h-10 pl-10 w-[300px] bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20 transition-all"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="h-6 w-px bg-slate-200 mx-1" />
            <div className="flex items-center gap-1.5 px-3 py-2 bg-white/60 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-500 cursor-pointer hover:bg-white/80 transition-all">
               <Filter className="h-3 w-3 text-primary" />
               Филтр
            </div>
          </div>
        </div>

        {/* ── Grid ───────────────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
           {loading ? (
              Array.from({ length: 9 }).map((_, i) => (
                 <div key={i} className="premium-card p-6 space-y-4">
                    <div className="flex items-center gap-4">
                       <Skeleton className="h-12 w-12 rounded-2xl" />
                       <div className="space-y-2">
                          <Skeleton className="h-4 w-32" />
                          <Skeleton className="h-3 w-20" />
                       </div>
                    </div>
                    <Skeleton className="h-8 w-full rounded-xl" />
                 </div>
              ))
           ) : filtered.length === 0 ? (
              <div className="col-span-full py-20 text-center">
                 <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-dashed border-slate-200">
                    <User className="h-8 w-8 text-slate-300" />
                 </div>
                 <p className="text-sm text-muted-foreground italic">Омӯзгорон ёфт нашуданд</p>
              </div>
           ) : (
              filtered.map((r) => {
                 const role = ROLE_LABEL[r.role] ?? { label: r.role, tone: "neutral" };
                 return (
                    <div 
                      key={`${r.userId}-${r.role}`} 
                      onClick={() => navigate(`/${base}/teachers/${r.userId}`)}
                      className="premium-card p-6 group hover:border-primary/30 transition-all hover:shadow-xl hover:-translate-y-1 relative overflow-hidden cursor-pointer"
                    >
                       <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                          <ShieldCheck className="h-16 w-16 text-primary" />
                       </div>

                       <div className="flex items-start gap-4 mb-5">
                          <Avatar className="h-14 w-14 rounded-2xl ring-2 ring-white shadow-md">
                             {r.avatarUrl && <AvatarImage src={r.avatarUrl} className="object-cover" />}
                             <AvatarFallback className="bg-primary/5 text-primary text-sm font-black">
                                {initials(r.fullName.split(" ")[1], r.fullName.split(" ")[0])}
                             </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                             <h4 className="font-bold text-sm leading-tight group-hover:text-primary transition-colors truncate">
                                {r.fullName}
                             </h4>
                             <div className="mt-1.5">
                                <SmartBadge variant={role.tone} className="text-[9px] px-2 py-0.5">
                                   {role.label}
                                </SmartBadge>
                             </div>
                          </div>
                       </div>

                       <div className="space-y-3">
                          <div className="flex items-center gap-3 text-xs text-slate-600 font-medium">
                             <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                             <span className="truncate">{r.departmentName ?? "Кафедраи муайян нашудааст"}</span>
                          </div>
                          <div className="flex items-center gap-3 text-xs text-slate-600 font-medium">
                             <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                             <span className="truncate">{r.email ?? "Email мавҷуд нест"}</span>
                          </div>
                       </div>

                       <div className="mt-6 pt-5 border-t border-slate-50 flex items-center justify-between">
                          <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Тафсилот</span>
                          <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-all">
                             <ChevronRight className="h-4 w-4" />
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
