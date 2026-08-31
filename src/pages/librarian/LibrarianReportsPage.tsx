import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "react-router-dom";
import { Download, BookMarked, Globe, Layers, FileSpreadsheet, ListOrdered, PieChart, LineChart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const LANG_LABEL: Record<string, string> = { tg: "Тоҷикӣ", ru: "Русӣ", en: "Англисӣ" };

const LANG_COLOR: Record<string, { bg: string; color: string }> = {
  tg: { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  ru: { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
  en: { bg: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)" },
};
const langColor = (l: string) => LANG_COLOR[l] ?? { bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };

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
    const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `library-report-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    URL.revokeObjectURL(url);
    toast.success("Гузориш содирот шуд");
  };

  return (
    <div className="space-y-5 w-full">

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Аналитикаи китобхона</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            Оморҳои зеркашӣ, забонҳо, категорияҳо ва содирот
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={exportCSV} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
            <FileSpreadsheet className="h-3.5 w-3.5" /> CSV
          </Button>
          <Button asChild size="sm" className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
            <Link to="/librarian/catalog">
              <BookMarked className="h-3.5 w-3.5" /> Каталог
            </Link>
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: Download,   label: "Зеркашии умумӣ", value: stats.totalDl,                     color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
          { icon: BookMarked, label: "Китобҳо",         value: stats.totalBooks,                  color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
          { icon: Globe,      label: "Забонҳо",         value: Object.keys(stats.byLang).length,  color: "hsl(263 76% 52%)", bg: "hsl(263 80% 60% / 0.12)" },
          { icon: Layers,     label: "Категорияҳо",     value: stats.topCats.length,               color: "hsl(38 84% 38%)",  bg: "hsl(38 92% 50% / 0.12)"  },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Top books */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-2 px-4 pt-4 pb-3">
            <ListOrdered className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Топ-10 китоби сербоздид</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px]">
              <thead>
                <tr style={{ borderTop: "1px solid hsl(var(--border))", borderBottom: "1px solid hsl(var(--border))" }}>
                  <th className="text-left px-4 py-2 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))", width: 40 }}>№</th>
                  <th className="text-left px-2 py-2 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Унвон</th>
                  <th className="text-left px-2 py-2 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Забон</th>
                  <th className="text-right px-4 py-2 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Зеркашӣ</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
                {stats.top10.length === 0 ? (
                  <tr><td colSpan={4} className="py-8 text-center text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот нест</td></tr>
                ) : (stats.top10 as any[]).map((b, i) => {
                  const lang = b.language || "tg";
                  const lc = langColor(lang);
                  return (
                    <tr key={b.id} className="transition-colors hover:bg-[hsl(var(--muted)/0.4)]">
                      <td className="px-4 py-2.5" style={{ color: "hsl(var(--muted-foreground))" }}>{i + 1}</td>
                      <td className="px-2 py-2.5">
                        <div className="font-medium" style={{ color: "hsl(var(--foreground))" }}>{b.title}</div>
                        {b.author && <div className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{b.author}</div>}
                      </td>
                      <td className="px-2 py-2.5">
                        <span className="inline-flex items-center text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: lc.bg, color: lc.color }}>
                          {lang.toUpperCase()}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums"><strong style={{ color: "hsl(var(--foreground))" }}>{b.downloads_count || 0}</strong></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* By category */}
        <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-2 pb-3">
            <PieChart className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Аз рӯи категория (Топ-5)</h3>
          </div>
          {stats.topCats.length === 0 ? (
            <p className="text-[12.5px] py-6 text-center" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот нест</p>
          ) : (
            <div className="space-y-3">
              {stats.topCats.map(([cat, val]) => (
                <div key={cat}>
                  <div className="flex justify-between text-[12.5px] mb-1">
                    <span style={{ color: "hsl(var(--foreground))" }}>{cat}</span>
                    <strong style={{ color: "hsl(var(--foreground))" }}>{val}</strong>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: "hsl(263 80% 60% / 0.15)" }}>
                    <div className="h-full rounded-full" style={{ width: `${(val / stats.maxCat) * 100}%`, background: "hsl(263 76% 52%)" }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* By language */}
        <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-2 pb-3">
            <Globe className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Аз рӯи забон</h3>
          </div>
          {Object.keys(stats.byLang).length === 0 ? (
            <p className="text-[12.5px] py-6 text-center" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот нест</p>
          ) : (
            <div className="space-y-3">
              {Object.entries(stats.byLang).map(([lang, count]) => {
                const pct = Math.round((count / stats.totalBooks) * 100);
                return (
                  <div key={lang}>
                    <div className="flex justify-between text-[12.5px] mb-1">
                      <span style={{ color: "hsl(var(--foreground))" }}>
                        <Globe className="inline h-3 w-3 mr-1" style={{ color: "hsl(var(--muted-foreground))" }} /> {LANG_LABEL[lang] || lang.toUpperCase()}
                      </span>
                      <strong style={{ color: "hsl(var(--foreground))" }}>{count} · {pct}%</strong>
                    </div>
                    <div className="h-2 rounded-full overflow-hidden" style={{ background: "hsl(217 91% 60% / 0.15)" }}>
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: "hsl(217 80% 48%)" }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Downloads dynamics */}
        <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-2 pb-3">
            <LineChart className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Динамикаи зеркашӣ (моҳҳои охир)</h3>
          </div>
          {stats.months.length === 0 ? (
            <p className="text-[12.5px] py-6 text-center" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот нест</p>
          ) : (
            <div className="flex items-end gap-2 h-40 pt-4">
              {stats.months.map(([m, v]) => (
                <div key={m} className="flex-1 flex flex-col items-center gap-1">
                  <div className="text-[11px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{v}</div>
                  <div className="w-full rounded-t-md bg-gradient-to-t"
                       style={{ height: `${(v / stats.maxMonth) * 100}%`, minHeight: 4, backgroundImage: "linear-gradient(to top, hsl(160 68% 30%), hsl(160 70% 36% / 0.5))" }} />
                  <div className="text-[10.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{m}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
