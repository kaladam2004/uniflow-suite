import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Users, Download, Search, TrendingUp, ArrowUpRight } from "lucide-react";

const ROLE_LABEL: Record<string, string> = {
  student: "Донишҷӯ", teacher: "Омӯзгор", librarian: "Китобдор",
  dean: "Декан", admin: "Маъмур", super_admin: "Супер-маъмур",
};

export default function LibrarianReadersPage() {
  const [search, setSearch] = useState("");

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["librarian-readers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("book_download_logs")
        .select("user_id, downloaded_at, books(title), profiles:user_id(first_name, last_name, role)")
        .order("downloaded_at", { ascending: false })
        .limit(2000);
      if (error) throw error;
      return data ?? [];
    },
  });

  const aggregated = useMemo(() => {
    const map: Record<string, { id: string; name: string; role?: string; count: number; lastAt: string; lastBook: string }> = {};
    (rows as any[]).forEach((r) => {
      const id = r.user_id;
      const name = r.profiles ? `${r.profiles.last_name ?? ""} ${r.profiles.first_name ?? ""}`.trim() : "Номаълум";
      if (!map[id]) {
        map[id] = { id, name: name || "Номаълум", role: r.profiles?.role, count: 0, lastAt: r.downloaded_at, lastBook: r.books?.title ?? "—" };
      }
      map[id].count++;
      if (new Date(r.downloaded_at) > new Date(map[id].lastAt)) {
        map[id].lastAt = r.downloaded_at;
        map[id].lastBook = r.books?.title ?? "—";
      }
    });
    return Object.values(map).sort((a, b) => b.count - a.count);
  }, [rows]);

  const filtered = aggregated.filter((r) => !search || r.name.toLowerCase().includes(search.toLowerCase()));

  const stats = useMemo(() => {
    const now = Date.now();
    const dl30 = (rows as any[]).filter((r) => now - new Date(r.downloaded_at).getTime() < 30 * 86400000);
    const active30 = new Set(dl30.map((r) => r.user_id)).size;
    return {
      readers: aggregated.length,
      active30,
      totalDl: rows.length,
      avg: aggregated.length ? Math.round((rows.length / aggregated.length) * 10) / 10 : 0,
    };
  }, [aggregated, rows]);

  const mainStats = [
    { label: "ҲАМАИ ХОНАНДАГОН", value: stats.readers, icon: Users, color: "violet", sub: "Умумӣ" },
    { label: "ФАЪОЛ — 30 РӮЗ", value: stats.active30, icon: TrendingUp, color: "emerald", sub: "30 рӯз" },
    { label: "ЗЕРКАШИИ УМУМӢ", value: stats.totalDl, icon: Download, color: "blue", sub: "Ҳамагӣ" },
    { label: "МИЁНА", value: stats.avg, icon: ArrowUpRight, color: "rose", sub: "Ба хонанда" },
  ];

  return (
    <div className="space-y-10 pb-20 animate-in fade-in duration-700">
      {/* Header */}
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="h-1 w-10 bg-primary rounded-full" />
          <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">Китобхона</span>
        </div>
        <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">
          Хонандагони китобхона
        </h1>
        <p className="text-slate-400 font-bold text-lg">Рӯйхати истифодабарандагон бо омори зеркашӣ</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {mainStats.map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
            <PremiumCard className="p-6 h-44 flex flex-col justify-between group hover:shadow-2xl transition-all border-none">
              <div className="flex justify-between items-start">
                <div className={cn(
                  "w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg transition-transform group-hover:scale-110 duration-500",
                  s.color === "blue" ? "bg-blue-50 text-blue-600 shadow-blue-100" :
                  s.color === "violet" ? "bg-violet-50 text-violet-600 shadow-violet-100" :
                  s.color === "emerald" ? "bg-emerald-50 text-emerald-600 shadow-emerald-100" :
                  "bg-rose-50 text-rose-600 shadow-rose-100"
                )}>
                  <s.icon className="h-6 w-6" />
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-200 group-hover:text-slate-400 transition-colors" />
              </div>
              <div>
                <h3 className="text-4xl font-black text-slate-900 leading-none">{s.value}</h3>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{s.label}</span>
                  <span className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter">{s.sub}</span>
                </div>
              </div>
            </PremiumCard>
          </motion.div>
        ))}
      </div>

      {/* Readers Table */}
      <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
        <div className="p-6 border-b bg-white/50 backdrop-blur-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <h3 className="text-xl font-black tracking-tight flex items-center gap-3">
            <Users className="h-5 w-5 text-primary" />
            Хонандагон аз рӯи фаъолнокӣ
            <Badge className="bg-primary text-white rounded-lg font-black">{filtered.length}</Badge>
          </h3>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Ҷустуҷӯи хонанда..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-10 w-[220px] rounded-xl border-slate-200"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="p-16 text-center text-slate-400 font-bold">Боргузорӣ...</div>
        ) : filtered.length === 0 ? (
          <div className="p-16 text-center">
            <Users className="h-12 w-12 text-slate-200 mx-auto mb-4" />
            <p className="text-slate-400 font-bold">Хонанда ёфт нашуд</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50">
                  <th className="text-left px-6 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest w-10">#</th>
                  <th className="text-left px-6 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Хонанда</th>
                  <th className="text-left px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Нақш</th>
                  <th className="text-left px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Китоби охирин</th>
                  <th className="text-left px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Санаи охирин</th>
                  <th className="text-right px-6 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Зеркашӣ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.slice(0, 100).map((r, i) => (
                  <tr key={r.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4 text-xs font-black text-slate-300">{i + 1}</td>
                    <td className="px-6 py-4 font-bold text-slate-900">{r.name}</td>
                    <td className="px-4 py-4">
                      {r.role ? (
                        <Badge className="bg-blue-50 text-blue-700 border border-blue-200 font-bold rounded-lg text-[10px]">
                          {ROLE_LABEL[r.role] ?? r.role}
                        </Badge>
                      ) : "—"}
                    </td>
                    <td className="px-4 py-4 text-xs font-bold text-slate-500 max-w-[180px] truncate">{r.lastBook}</td>
                    <td className="px-4 py-4 text-xs font-bold text-slate-400">
                      {new Date(r.lastAt).toLocaleDateString("ru-RU")}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className="text-lg font-black text-primary">{r.count}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PremiumCard>
    </div>
  );
}
