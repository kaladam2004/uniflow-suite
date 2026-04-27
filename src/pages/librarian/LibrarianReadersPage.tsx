import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "react-router-dom";
import { Users, Download, Search, Sparkles, BookMarked, TrendingUp } from "lucide-react";
import { SmartCard, SmartStatCard, SmartBadge } from "@/components/smart";
import { Input } from "@/components/ui/input";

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

  return (
    <div className="space-y-5">
      <div className="smart-card relative overflow-hidden bg-gradient-to-r from-[hsl(var(--sm-navy))] to-[hsl(var(--sm-navy-soft))] text-white">
        <div className="relative z-10 p-6 flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider opacity-80">
              <Sparkles className="h-3.5 w-3.5" /> Китобхона · Хонандагон
            </div>
            <h2 className="mt-1 text-2xl font-bold">Хонандагони китобхона</h2>
            <p className="text-sm opacity-80 mt-1">Рӯйхати истифодабарандагон бо омори зеркашӣ</p>
          </div>
          <Link to="/librarian/catalog" className="smart-pill bg-white/10 hover:bg-white/20 text-white border-white/20">
            <BookMarked className="h-3.5 w-3.5 mr-1" /> Каталог
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SmartStatCard label="Ҳамаи хонандагон" value={stats.readers} icon={Users} tone="violet" />
        <SmartStatCard label="Фаъол — 30 рӯз" value={stats.active30} icon={TrendingUp} tone="green" />
        <SmartStatCard label="Зеркашии умумӣ" value={stats.totalDl} icon={Download} tone="blue" />
        <SmartStatCard label="Миёна ба хонанда" value={stats.avg} icon={Download} tone="amber" />
      </div>

      <SmartCard title="Хонандагон аз рӯи фаъолнокӣ" number="01">
        <div className="mb-3 relative max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[hsl(var(--sm-text-muted))]" />
          <Input
            placeholder="Ҷустуҷӯи хонанда..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9 text-sm"
          />
        </div>
        {isLoading ? (
          <div className="py-10 text-center text-[12.5px] text-[hsl(var(--sm-text-muted))]">Боркунӣ...</div>
        ) : filtered.length === 0 ? (
          <div className="py-10 text-center text-[12.5px] text-[hsl(var(--sm-text-muted))]">Хонанда ёфт нашуд</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="smart-table">
              <thead>
                <tr>
                  <th style={{ width: 40 }}>№</th>
                  <th>Хонанда</th>
                  <th>Нақш</th>
                  <th>Китоби охирин</th>
                  <th>Санаи охирин</th>
                  <th className="text-right" style={{ width: 100 }}>Зеркашӣ</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 100).map((r, i) => (
                  <tr key={r.id}>
                    <td className="text-[hsl(var(--sm-text-muted))]">{i + 1}</td>
                    <td className="font-medium">{r.name}</td>
                    <td>{r.role ? <SmartBadge variant="info">{r.role}</SmartBadge> : "—"}</td>
                    <td className="text-[12.5px]">{r.lastBook}</td>
                    <td className="text-[11.5px] text-[hsl(var(--sm-text-muted))]">
                      {new Date(r.lastAt).toLocaleDateString("tg-TJ")}
                    </td>
                    <td className="smart-table-num"><strong>{r.count}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SmartCard>
    </div>
  );
}
