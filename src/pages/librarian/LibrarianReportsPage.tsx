import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "react-router-dom";
import { BarChart3, Download, BookMarked, Sparkles, Globe, Layers, FileSpreadsheet } from "lucide-react";
import { SmartCard, SmartStatCard, SmartBadge } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const LANG_LABEL: Record<string, string> = { tg: "Тоҷикӣ", ru: "Русӣ", en: "Англисӣ" };

export default function LibrarianReportsPage() {
  const { data: books = [] } = useQuery({
    queryKey: ["reports-books"],
    queryFn: async () => {
      const { data } = await supabase
        .from("books")
        .select("id, title, author, language, downloads_count, category:book_categories(name_tg)")
        .is("deleted_at", null);
      return data ?? [];
    },
  });

  const { data: dlLogs = [] } = useQuery({
    queryKey: ["reports-dl"],
    queryFn: async () => {
      const { data } = await supabase
        .from("book_download_logs")
        .select("id, downloaded_at, book_id")
        .order("downloaded_at", { ascending: false })
        .limit(5000);
      return data ?? [];
    },
  });

  const stats = useMemo(() => {
    const totalDl = dlLogs.length;
    const byMonth: Record<string, number> = {};
    dlLogs.forEach((d: any) => {
      const m = new Date(d.downloaded_at).toLocaleString("tg-TJ", { month: "short" });
      byMonth[m] = (byMonth[m] || 0) + 1;
    });
    const months = Object.entries(byMonth).slice(0, 6);
    const maxMonth = Math.max(1, ...months.map(([, v]) => v));

    const byLang: Record<string, number> = {};
    books.forEach((b: any) => { byLang[b.language || "tg"] = (byLang[b.language || "tg"] || 0) + 1; });

    const byCat: Record<string, number> = {};
    books.forEach((b: any) => {
      const c = b.category?.name_tg || "Бе категория";
      byCat[c] = (byCat[c] || 0) + (b.downloads_count || 0);
    });
    const topCats = Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const maxCat = Math.max(1, ...topCats.map(([, v]) => v));

    const top10 = [...books].sort((a: any, b: any) => (b.downloads_count || 0) - (a.downloads_count || 0)).slice(0, 10);

    return { totalDl, months, maxMonth, byLang, topCats, maxCat, top10, totalBooks: books.length };
  }, [books, dlLogs]);

  const exportCSV = () => {
    const header = ["#", "Унвон", "Муаллиф", "Забон", "Категория", "Зеркашӣ"];
    const lines = [header.join(",")];
    (books as any[]).forEach((b, i) => {
      lines.push([i + 1, `"${b.title.replace(/"/g, '""')}"`, `"${(b.author || "").replace(/"/g, '""')}"`, b.language, `"${b.category?.name_tg || ""}"`, b.downloads_count || 0].join(","));
    });
    const blob = new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `library-report-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    URL.revokeObjectURL(url);
    toast.success("Гузориш содирот шуд");
  };

  return (
    <div className="space-y-5">
      <div className="smart-card relative overflow-hidden bg-gradient-to-r from-[hsl(var(--sm-navy))] to-[hsl(var(--sm-navy-soft))] text-white">
        <div className="relative z-10 p-6 flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider opacity-80">
              <Sparkles className="h-3.5 w-3.5" /> Китобхона · Гузоришҳо
            </div>
            <h2 className="mt-1 text-2xl font-bold">Аналитикаи китобхона</h2>
            <p className="text-sm opacity-80 mt-1">Оморҳои зеркашӣ, забонҳо, категорияҳо ва содирот</p>
          </div>
          <div className="flex gap-2">
            <button onClick={exportCSV} className="smart-pill bg-white/10 hover:bg-white/20 text-white border-white/20">
              <FileSpreadsheet className="h-3.5 w-3.5 mr-1" /> CSV
            </button>
            <Link to="/librarian/catalog" className="smart-pill bg-white/10 hover:bg-white/20 text-white border-white/20">
              <BookMarked className="h-3.5 w-3.5 mr-1" /> Каталог
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SmartStatCard label="Зеркашии умумӣ" value={stats.totalDl} icon={Download} tone="green" />
        <SmartStatCard label="Китобҳо" value={stats.totalBooks} icon={BookMarked} tone="blue" />
        <SmartStatCard label="Забонҳо" value={Object.keys(stats.byLang).length} icon={Globe} tone="violet" />
        <SmartStatCard label="Категорияҳо" value={stats.topCats.length} icon={Layers} tone="amber" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Top books */}
        <SmartCard title="Топ-10 китоби сербоздид" number="01" flush>
          <div className="overflow-x-auto">
            <table className="smart-table">
              <thead>
                <tr>
                  <th style={{ width: 40 }}>№</th>
                  <th>Унвон</th>
                  <th>Забон</th>
                  <th className="text-right">Зеркашӣ</th>
                </tr>
              </thead>
              <tbody>
                {stats.top10.length === 0 ? (
                  <tr><td colSpan={4} className="py-8 text-center text-[12.5px] text-[hsl(var(--sm-text-muted))]">Маълумот нест</td></tr>
                ) : (stats.top10 as any[]).map((b, i) => (
                  <tr key={b.id}>
                    <td className="text-[hsl(var(--sm-text-muted))]">{i + 1}</td>
                    <td>
                      <div className="font-medium">{b.title}</div>
                      {b.author && <div className="text-[11.5px] text-[hsl(var(--sm-text-muted))]">{b.author}</div>}
                    </td>
                    <td><SmartBadge variant="info">{(b.language || "tg").toUpperCase()}</SmartBadge></td>
                    <td className="smart-table-num"><strong>{b.downloads_count || 0}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SmartCard>

        {/* By category */}
        <SmartCard title="Аз рӯи категория (Топ-5)" number="02">
          {stats.topCats.length === 0 ? (
            <p className="text-[12.5px] text-[hsl(var(--sm-text-muted))] py-6 text-center">Маълумот нест</p>
          ) : (
            <div className="space-y-3">
              {stats.topCats.map(([cat, val]) => (
                <div key={cat}>
                  <div className="flex justify-between text-[12.5px] mb-1">
                    <span className="text-[hsl(var(--sm-text))]">{cat}</span>
                    <strong>{val}</strong>
                  </div>
                  <div className="h-2 rounded-full bg-[hsl(var(--sm-violet-soft))] overflow-hidden">
                    <div className="h-full bg-[hsl(var(--sm-violet))]" style={{ width: `${(val / stats.maxCat) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </SmartCard>

        {/* By language */}
        <SmartCard title="Аз рӯи забон" number="03">
          {Object.keys(stats.byLang).length === 0 ? (
            <p className="text-[12.5px] text-[hsl(var(--sm-text-muted))] py-6 text-center">Маълумот нест</p>
          ) : (
            <div className="space-y-3">
              {Object.entries(stats.byLang).map(([lang, count]) => {
                const pct = Math.round((count / stats.totalBooks) * 100);
                return (
                  <div key={lang}>
                    <div className="flex justify-between text-[12.5px] mb-1">
                      <span><Globe className="inline h-3 w-3 mr-1 text-[hsl(var(--sm-text-muted))]" /> {LANG_LABEL[lang] || lang.toUpperCase()}</span>
                      <strong>{count} · {pct}%</strong>
                    </div>
                    <div className="h-2 rounded-full bg-[hsl(var(--sm-blue-soft))] overflow-hidden">
                      <div className="h-full bg-[hsl(var(--sm-blue))]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </SmartCard>

        {/* Downloads dynamics */}
        <SmartCard title="Динамикаи зеркашӣ (моҳҳои охир)" number="04">
          {stats.months.length === 0 ? (
            <p className="text-[12.5px] text-[hsl(var(--sm-text-muted))] py-6 text-center">Маълумот нест</p>
          ) : (
            <div className="flex items-end gap-2 h-40 pt-4">
              {stats.months.map(([m, v]) => (
                <div key={m} className="flex-1 flex flex-col items-center gap-1">
                  <div className="text-[11px] font-semibold text-[hsl(var(--sm-text))]">{v}</div>
                  <div className="w-full rounded-t-md bg-gradient-to-t from-[hsl(var(--sm-green))] to-[hsl(var(--sm-green-soft))]"
                       style={{ height: `${(v / stats.maxMonth) * 100}%`, minHeight: 4 }} />
                  <div className="text-[10.5px] text-[hsl(var(--sm-text-muted))] truncate">{m}</div>
                </div>
              ))}
            </div>
          )}
        </SmartCard>
      </div>
    </div>
  );
}
