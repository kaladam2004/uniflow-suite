import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { BookOpen, Download, Users, Search, Clock, BookMarked, ArrowUpRight } from "lucide-react";

const ROLE_LABEL: Record<string, string> = {
  student: "Донишҷӯ", teacher: "Омӯзгор", librarian: "Китобдор",
  dean: "Декан", admin: "Маъмур", super_admin: "Супер-маъмур",
};

export default function LibrarianLoansPage() {
  const [search, setSearch] = useState("");

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ["librarian-loans"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("book_download_logs")
        .select("id, downloaded_at, book:books(title, author, language), profile:profiles(first_name, last_name, role)")
        .order("downloaded_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data ?? [];
    },
  });

  const filtered = (logs as any[]).filter((l) => {
    if (!search) return true;
    const name = `${l.profile?.last_name ?? ""} ${l.profile?.first_name ?? ""}`.toLowerCase();
    const title = (l.book?.title ?? "").toLowerCase();
    const q = search.toLowerCase();
    return name.includes(q) || title.includes(q);
  });

  const uniqueBooks   = new Set((logs as any[]).map((l) => l.book?.title)).size;
  const uniqueReaders = new Set((logs as any[]).map((l) => (l.profile?.first_name ?? "") + (l.profile?.last_name ?? ""))).size;

  const mainStats = [
    { label: "ҶАМЪИ ЗЕРКАШИҲО", value: logs.length, icon: Download, color: "blue", sub: "Умумӣ" },
    { label: "КИТОБҲОИ БЕНАЗИР", value: uniqueBooks, icon: BookOpen, color: "emerald", sub: "Гуногун" },
    { label: "ХОНАНДАГОН", value: uniqueReaders, icon: Users, color: "violet", sub: "Беназир" },
    { label: "НИШОН ДОДА МЕШ.", value: Math.min(filtered.length, 200), icon: BookMarked, color: "rose", sub: "Натиҷа" },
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
          Таърихи зеркашиҳо
        </h1>
        <p className="text-slate-400 font-bold text-lg">Рӯйхати пурраи боргиришҳои PDF-китобҳо</p>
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

      {/* Table Card */}
      <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
        <div className="p-6 border-b bg-white/50 backdrop-blur-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <h3 className="text-xl font-black tracking-tight flex items-center gap-3">
            <Download className="h-5 w-5 text-primary" />
            Рӯйхати зеркашиҳо
            <Badge className="bg-primary text-white rounded-lg font-black">{filtered.length}</Badge>
          </h3>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Китоб ё хонандаро ҷустуҷӯ кунед..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-10 w-[260px] rounded-xl border-slate-200"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="p-16 text-center text-slate-400 font-bold">Боргузорӣ...</div>
        ) : filtered.length === 0 ? (
          <div className="p-16 text-center">
            <Download className="h-12 w-12 text-slate-200 mx-auto mb-4" />
            <p className="text-slate-400 font-bold">Зеркашӣ ёфт нашуд</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/50">
                    <th className="text-left px-6 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest w-10">#</th>
                    <th className="text-left px-6 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Китоб</th>
                    <th className="text-left px-6 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Хонанда</th>
                    <th className="text-left px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Нақш</th>
                    <th className="text-left px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Забон</th>
                    <th className="text-right px-6 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Сана</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.slice(0, 200).map((log: any, i: number) => (
                    <tr key={log.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-4 text-xs font-black text-slate-300">{i + 1}</td>
                      <td className="px-6 py-4">
                        <div className="font-bold text-slate-900">{log.book?.title ?? "—"}</div>
                        {log.book?.author && (
                          <div className="text-xs text-slate-400 font-bold">{log.book.author}</div>
                        )}
                      </td>
                      <td className="px-6 py-4 font-bold text-slate-700">
                        {log.profile
                          ? `${log.profile.last_name ?? ""} ${log.profile.first_name ?? ""}`.trim() || "—"
                          : "—"}
                      </td>
                      <td className="px-4 py-4">
                        {log.profile?.role ? (
                          <Badge className="bg-blue-50 text-blue-700 border border-blue-200 font-bold rounded-lg text-[10px]">
                            {ROLE_LABEL[log.profile.role] ?? log.profile.role}
                          </Badge>
                        ) : "—"}
                      </td>
                      <td className="px-4 py-4">
                        {log.book?.language && (
                          <Badge className="bg-slate-100 text-slate-600 border border-slate-200 font-bold rounded-lg text-[10px]">
                            {log.book.language.toUpperCase()}
                          </Badge>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400">
                          <Clock className="h-3 w-3" />
                          {log.downloaded_at
                            ? new Date(log.downloaded_at).toLocaleString("ru-RU", {
                                day: "2-digit", month: "2-digit", year: "numeric",
                                hour: "2-digit", minute: "2-digit",
                              })
                            : "—"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filtered.length > 200 && (
              <div className="px-6 py-3 border-t border-slate-100 text-xs font-bold text-slate-400">
                Фақат 200 аввали {filtered.length} натиҷа нишон дода мешавад
              </div>
            )}
          </>
        )}
      </PremiumCard>
    </div>
  );
}
