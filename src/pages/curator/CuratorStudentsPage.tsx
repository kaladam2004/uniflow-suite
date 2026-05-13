import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { motion } from "framer-motion";
import { cn, initials } from "@/lib/utils";
import { Users, Search, ArrowRight, UserCheck, Wallet, ArrowUpRight } from "lucide-react";
import { useState, useMemo } from "react";
import { useCuratorGroup } from "./useCuratorGroup";

export default function CuratorStudentsPage() {
  const { groupId, group, loading } = useCuratorGroup();
  const navigate = useNavigate();
  const [q, setQ] = useState("");

  const { data: students = [], isLoading } = useQuery({
    queryKey: ["curator-students-full", groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select(`
          id, student_id_number, status, course, funding_type,
          profile:profiles!students_profile_fkey(first_name, last_name, email, phone, avatar_url)
        `)
        .eq("group_id", groupId!)
        .is("deleted_at", null)
        .order("created_at");
      return (data ?? []) as any[];
    },
  });

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return students;
    return students.filter((s) => {
      const name = `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""}`.toLowerCase();
      return name.includes(term) || (s.student_id_number ?? "").toLowerCase().includes(term);
    });
  }, [students, q]);

  const activeCount = students.filter((s: any) => s.status === "active").length;
  const budgetCount = students.filter((s: any) => s.funding_type === "budget").length;

  const statusStyle = (status: string) => {
    if (status === "active") return "bg-emerald-50 text-emerald-700 border border-emerald-200";
    if (status === "expelled") return "bg-red-50 text-red-700 border border-red-200";
    return "bg-slate-100 text-slate-600 border border-slate-200";
  };
  const statusLabel = (status: string) => {
    if (status === "active") return "Фаъол";
    if (status === "expelled") return "Хориҷ";
    if (status === "academic_leave") return "Таъхир";
    if (status === "graduated") return "Хатмкарда";
    return status ?? "—";
  };

  if (loading) return <div className="p-8 text-sm text-slate-400 font-bold">Боргузорӣ...</div>;
  if (!groupId) {
    return (
      <div className="py-24 text-center">
        <Users className="h-16 w-16 mx-auto mb-4 text-slate-200" />
        <p className="text-slate-400 font-bold">Шумо ба ягон гурӯҳ куратор таъин нашудаед.</p>
      </div>
    );
  }

  return (
    <div className="space-y-10 pb-20 animate-in fade-in duration-700">
      {/* Header */}
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="h-1 w-10 bg-primary rounded-full" />
          <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">Куратор</span>
        </div>
        <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">
          Гурӯҳи {group?.name}
        </h1>
        <p className="text-slate-400 font-bold text-lg">Рӯйхати донишҷӯёни гурӯҳ</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { label: "ҲАМАИ ДОНИШҶӮЁН", value: students.length, icon: Users, color: "blue", sub: "Умумӣ" },
          { label: "ФАЪОЛ", value: activeCount, icon: UserCheck, color: "emerald", sub: "Таҳсил" },
          { label: "БУҶЕТӢ", value: budgetCount, icon: Wallet, color: "violet", sub: "Маблағгузорӣ" },
          { label: "КУРС", value: group?.course ?? "—", icon: ArrowUpRight, color: "rose", sub: "Дараҷа" },
        ].map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
            <PremiumCard className="p-6 h-40 flex flex-col justify-between group hover:shadow-2xl transition-all border-none">
              <div className="flex justify-between items-start">
                <div className={cn(
                  "w-11 h-11 rounded-2xl flex items-center justify-center shadow-lg transition-transform group-hover:scale-110 duration-500",
                  s.color === "blue" ? "bg-blue-50 text-blue-600 shadow-blue-100" :
                  s.color === "violet" ? "bg-violet-50 text-violet-600 shadow-violet-100" :
                  s.color === "emerald" ? "bg-emerald-50 text-emerald-600 shadow-emerald-100" :
                  "bg-rose-50 text-rose-600 shadow-rose-100"
                )}>
                  <s.icon className="h-5 w-5" />
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-200 group-hover:text-slate-400 transition-colors" />
              </div>
              <div>
                <h3 className="text-3xl font-black text-slate-900 leading-none">{s.value}</h3>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{s.label}</span>
                  <span className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter">{s.sub}</span>
                </div>
              </div>
            </PremiumCard>
          </motion.div>
        ))}
      </div>

      {/* Student List */}
      <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
        <div className="p-6 border-b bg-white/50 backdrop-blur-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <h3 className="text-xl font-black tracking-tight flex items-center gap-3">
            <Users className="h-5 w-5 text-primary" />
            Донишҷӯён
            <Badge className="bg-primary text-white rounded-lg font-black">{students.length}</Badge>
          </h3>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Ном ё ID..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="pl-9 h-10 w-[220px] rounded-xl border-slate-200"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="p-16 text-center text-slate-400 font-bold">Боргузорӣ...</div>
        ) : filtered.length === 0 ? (
          <div className="p-16 text-center">
            <Users className="h-12 w-12 text-slate-200 mx-auto mb-4" />
            <p className="text-slate-400 font-bold">Донишҷӯ ёфт нашуд</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((s: any, i: number) => (
              <div
                key={s.id}
                onClick={() => navigate(`/shared/students/${s.id}`)}
                className="flex items-center justify-between px-6 py-4 hover:bg-slate-50/70 transition-colors group flex-wrap gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-4">
                  <span className="text-xs font-black text-slate-300 w-5 text-right">{i + 1}</span>
                  <Avatar className="h-10 w-10 border-2 border-white shadow-sm group-hover:border-primary/20 transition-all">
                    <AvatarFallback className="bg-primary/10 text-primary font-black text-xs">
                      {initials(s.profile?.first_name, s.profile?.last_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-bold text-slate-900 text-sm group-hover:text-primary transition-colors">
                      {s.profile?.last_name} {s.profile?.first_name}
                    </p>
                    <p className="text-[11px] font-black text-slate-400 font-mono">{s.student_id_number ?? "—"}</p>
                  </div>
                </div>

                <div className="hidden md:block text-xs text-slate-500 font-bold">
                  {s.profile?.email && <div className="truncate max-w-[180px]">{s.profile.email}</div>}
                  {s.profile?.phone && <div className="text-slate-400">{s.profile.phone}</div>}
                </div>

                <div className="hidden sm:block text-xs font-bold text-slate-400">
                  {s.funding_type === "budget" ? "Буҷетӣ" : s.funding_type === "contract" ? "Шартномавӣ" : "—"}
                </div>

                <div className="flex items-center gap-3">
                  <Badge className={cn("font-bold rounded-lg text-[10px]", statusStyle(s.status))}>
                    {statusLabel(s.status)}
                  </Badge>
                  <div className="inline-flex items-center gap-1 text-primary text-xs font-black group-hover:underline">
                    Дидан <ArrowRight className="h-3 w-3" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </PremiumCard>
    </div>
  );
}
