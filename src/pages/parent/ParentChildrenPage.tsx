import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { motion } from "framer-motion";
import { Users, GraduationCap, BookOpen, Hash, Activity, School, UserCheck } from "lucide-react";
import { cn } from "@/lib/utils";

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  active:    { label: "Фаъол",       color: "emerald" },
  inactive:  { label: "Ғайрифаъол", color: "slate"   },
  graduated: { label: "Хатмкарда",  color: "blue"    },
  expelled:  { label: "Ихроҷшуда",  color: "rose"    },
};

export default function ParentChildrenPage() {
  const { user } = useAuth();

  const { data: links = [] } = useQuery({
    queryKey: ["parent-students", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("parent_students")
        .select("student_id")
        .eq("parent_id", user!.id);
      return data ?? [];
    },
  });

  const studentIds = (links as any[]).map((l) => l.student_id);

  const { data: students = [], isLoading } = useQuery({
    queryKey: ["parent-children", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select(
          "id, student_id_number, course, status, profile:profiles(first_name, last_name, avatar_url), group:groups(name, code), faculty:faculties(name_tg)"
        )
        .in("id", studentIds);
      return data ?? [];
    },
  });

  return (
    <div className="premium-page animate-in fade-in duration-500">
      <div className="max-w-[1200px] mx-auto space-y-8 px-6 pb-16">

        {/* Header */}
        <div className="relative overflow-hidden rounded-[2.5rem] bg-white border border-slate-200 p-8 shadow-sm flex items-center gap-6">
          <div className="absolute top-0 right-0 w-64 h-64 bg-violet-50 rounded-full blur-3xl pointer-events-none transform translate-x-1/2 -translate-y-1/2" />
          <div className="w-14 h-14 rounded-2xl flex-shrink-0 flex items-center justify-center" style={{ background: "var(--gradient-primary)" }}>
            <Users className="h-7 w-7 text-white" />
          </div>
          <div className="relative z-10">
            <div className="flex items-center gap-2 mb-1">
              <div className="px-2 py-0.5 rounded-full bg-violet-50 border border-violet-100 text-[10px] font-black text-violet-700 uppercase tracking-widest">
                Волидайн
              </div>
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Фарзандони ман</h1>
            <p className="text-sm text-slate-500 mt-0.5">Рӯйхати фарзандоне, ки ба ҳисоби шумо пайваст шудаанд</p>
          </div>
          <div className="ml-auto relative z-10">
            <div className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 font-bold text-sm">
              {(students as any[]).length} нафар
            </div>
          </div>
        </div>

        {/* Content */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2].map((i) => <Skeleton key={i} className="h-64 rounded-[2rem]" />)}
          </div>
        ) : (students as any[]).length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center border border-dashed border-slate-200 bg-white rounded-[2rem]">
            <div className="w-16 h-16 rounded-full bg-violet-50 flex items-center justify-center mb-6">
              <Users className="h-8 w-8 text-violet-400" />
            </div>
            <h3 className="text-xl font-bold text-slate-800 mb-2">Фарзанд пайваст нашудааст</h3>
            <p className="text-sm text-slate-500 max-w-sm">Барои пайваст кардани фарзанд ба маъмурият муроҷиат кунед.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {(students as any[]).map((s: any, i: number) => {
              const cfg = STATUS_CONFIG[s.status] ?? STATUS_CONFIG.active;
              const initials = [s.profile?.first_name?.[0], s.profile?.last_name?.[0]].filter(Boolean).join("").toUpperCase();
              return (
                <motion.div key={s.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
                  <PremiumCard className="p-6 border border-slate-100 hover:border-violet-200 transition-all duration-300 relative overflow-hidden group">
                    <div className="absolute -top-8 -right-8 w-32 h-32 bg-violet-50 rounded-full opacity-50 group-hover:opacity-80 transition-opacity duration-500" />

                    {/* Student Avatar & Name */}
                    <div className="flex items-center gap-4 mb-6 relative z-10">
                      <div className="w-16 h-16 rounded-2xl flex-shrink-0 flex items-center justify-center text-xl font-black text-white" style={{ background: "var(--gradient-primary)" }}>
                        {s.profile?.avatar_url ? (
                          <img src={s.profile.avatar_url} alt={initials} className="w-full h-full object-cover rounded-2xl" />
                        ) : initials || "?"}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-lg font-black text-slate-900 leading-tight truncate">
                          {s.profile?.last_name} {s.profile?.first_name}
                        </h3>
                        <p className="text-xs font-mono text-slate-400 mt-0.5">{s.student_id_number || "—"}</p>
                      </div>
                      <Badge className={cn(
                        "font-bold text-xs border-none flex-shrink-0",
                        cfg.color === "emerald" ? "bg-emerald-50 text-emerald-700" :
                        cfg.color === "blue"    ? "bg-blue-50 text-blue-700" :
                        cfg.color === "rose"    ? "bg-rose-50 text-rose-700" :
                        "bg-slate-100 text-slate-600"
                      )}>
                        {cfg.label}
                      </Badge>
                    </div>

                    {/* Info Grid */}
                    <div className="grid grid-cols-2 gap-3 relative z-10">
                      {[
                        { icon: School, label: "Факултет", value: s.faculty?.name_tg ?? "—" },
                        { icon: BookOpen, label: "Гурӯҳ", value: s.group?.name ?? "—" },
                        { icon: Hash, label: "Гурӯҳ коди", value: s.group?.code ?? "—" },
                        { icon: GraduationCap, label: "Курс", value: s.course ? `${s.course}-курс` : "—" },
                      ].map(({ icon: Icon, label, value }) => (
                        <div key={label} className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-100">
                          <Icon className="h-4 w-4 text-violet-400 mt-0.5 flex-shrink-0" />
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{label}</p>
                            <p className="text-sm font-semibold text-slate-700 truncate">{value}</p>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Status indicator */}
                    <div className="mt-4 pt-4 border-t border-slate-100 flex items-center gap-2 relative z-10">
                      <UserCheck className="h-3.5 w-3.5 text-slate-400" />
                      <span className="text-xs text-slate-500 font-medium">Ҳолат: <span className="font-bold text-slate-700">{cfg.label}</span></span>
                      <div className={cn(
                        "ml-auto w-2 h-2 rounded-full",
                        cfg.color === "emerald" ? "bg-emerald-400" :
                        cfg.color === "blue"    ? "bg-blue-400" :
                        cfg.color === "rose"    ? "bg-rose-400" :
                        "bg-slate-400"
                      )} />
                    </div>
                  </PremiumCard>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
