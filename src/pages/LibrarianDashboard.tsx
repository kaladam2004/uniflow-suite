import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  BookMarked, Download, Inbox, Users, ChevronRight,
  TrendingUp, ArrowUpRight, Activity, BookOpen,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AIInsightCard, type QuickInsight } from "@/components/profile360/AIInsightCard";

export default function LibrarianDashboard() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const { data: stats, isLoading } = useQuery({
    queryKey: ["librarian-overview-premium"],
    queryFn: async () => {
      const [booksRes, dlRes, subsRes, catsRes] = await Promise.all([
        supabase.from("books").select("id, language, downloads_count, is_published", { count: "exact" }).is("deleted_at", null),
        supabase.from("book_download_logs").select("id, downloaded_at, user_id"),
        supabase.from("teacher_book_submissions").select("id, status"),
        supabase.from("book_categories").select("id"),
      ]);
      const books = booksRes.data ?? [];
      const dl = dlRes.data ?? [];
      const subs = subsRes.data ?? [];
      const now = Date.now();
      const dl30 = dl.filter((d) => now - new Date(d.downloaded_at).getTime() < 30 * 86400000);
      const uniqueReaders = new Set(dl.map((d) => d.user_id)).size;
      const langs: Record<string, number> = {};
      books.forEach((b: any) => { langs[b.language || "tg"] = (langs[b.language || "tg"] || 0) + 1; });
      return {
        totalBooks: booksRes.count ?? books.length,
        publishedBooks: books.filter((b: any) => b.is_published).length,
        categories: catsRes.data?.length ?? 0,
        totalDownloads: dl.length,
        downloads30: dl30.length,
        uniqueReaders,
        pendingSubs: subs.filter((s: any) => s.status === "pending" || s.status === "submitted" || s.status === "under_review").length,
        approvedSubs: subs.filter((s: any) => s.status === "approved").length,
        languages: langs,
      };
    },
  });

  const { data: topBooks = [] } = useQuery({
    queryKey: ["librarian-top-books-premium"],
    queryFn: async () => {
      const { data } = await supabase
        .from("books")
        .select("id, title, author, downloads_count, language")
        .is("deleted_at", null)
        .order("downloads_count", { ascending: false })
        .limit(5);
      return data ?? [];
    },
  });

  const { data: recentDownloads = [] } = useQuery({
    queryKey: ["librarian-recent-dl-premium"],
    queryFn: async () => {
      const { data } = await supabase
        .from("book_download_logs")
        .select("id, downloaded_at, books(title, author)")
        .order("downloaded_at", { ascending: false })
        .limit(6);
      return data ?? [];
    },
  });

  const mainStats = [
    { label: t('librarian.statBooks'), value: stats?.totalBooks ?? 0, icon: BookMarked, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)", dot: "#818cf8", sub: t('librarian.statBooksSub') },
    { label: t('librarian.statDownloads'), value: stats?.downloads30 ?? 0, icon: Download, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)", dot: "#a78bfa", sub: t('librarian.statDownloadsSub') },
    { label: t('librarian.statReaders'), value: stats?.uniqueReaders ?? 0, icon: Users, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)", dot: "#34d399", sub: t('librarian.statReadersSub') },
    { label: t('librarian.statSubmissions'), value: stats?.pendingSubs ?? 0, icon: Inbox, color: "hsl(346 74% 48%)", bg: "hsl(346 74% 58% / 0.12)", dot: "#f87171", sub: t('librarian.statSubmissionsSub') },
  ];

  const quickLinks = [
    { label: t('librarian.catalogLink'), icon: BookMarked, path: "/librarian/catalog" },
    { label: t('librarian.submissionsLink'), icon: Inbox, path: "/librarian/submissions" },
    { label: t('librarian.downloadsLink'), icon: Download, path: "/librarian/loans" },
    { label: t('librarian.readersLink'), icon: Users, path: "/librarian/readers" },
    { label: t('librarian.reportsLink'), icon: TrendingUp, path: "/librarian/reports" },
  ];

  const publishRate = stats && stats.totalBooks > 0 ? Math.round((stats.publishedBooks / stats.totalBooks) * 100) : 0;

  const quickInsights: QuickInsight[] = [];
  if (stats) {
    quickInsights.push({
      text: `${stats.publishedBooks}/${stats.totalBooks} китоб нашр шудаанд (${publishRate}%)`,
      tone: publishRate >= 80 ? "good" : publishRate >= 50 ? "warning" : "critical",
    });
    quickInsights.push({
      text: `${stats.downloads30} зеркашӣ дар 30 рӯзи охир аз ${stats.uniqueReaders} хонандаи фаъол`,
      tone: "neutral",
    });
    if (stats.pendingSubs > 0) {
      quickInsights.push({
        text: `${stats.pendingSubs} фиристодаи нав дар интизории баррасӣ аст`,
        tone: stats.pendingSubs > 10 ? "critical" : "warning",
      });
    }
  }
  const aiPrompt = stats
    ? `Ту ёрдамчии идоракунии китобхона ҳастӣ. Дар асоси ин рақамҳо дар 2 ҷумлаи кӯтоҳи тоҷикӣ як маслиҳати амалӣ пешниҳод кун: ${stats.totalBooks} китоби умумӣ, ${stats.publishedBooks} нашршуда (${publishRate}%), ${stats.downloads30} зеркашӣ дар 30 рӯзи охир, ${stats.uniqueReaders} хонандаи фаъол, ${stats.pendingSubs} фиристодаи баррасинашуда. Танҳо матн, бе рӯйхат.`
    : null;

  return (
    <div className="space-y-5 w-full pb-6">
      {/* ── Aurora Hero ── */}
      <div className="relative overflow-hidden rounded-3xl p-7 text-white"
        style={{ background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 40%, #1e0a3c 70%, #0f172a 100%)" }}>
        <div className="absolute top-0 left-1/4 w-96 h-96 rounded-full opacity-20 blur-3xl pointer-events-none"
          style={{ background: "radial-gradient(circle, #6366f1, transparent)" }} />
        <div className="absolute bottom-0 right-1/4 w-64 h-64 rounded-full opacity-15 blur-3xl pointer-events-none"
          style={{ background: "radial-gradient(circle, #8b5cf6, transparent)" }} />
        <div className="relative z-10 flex flex-col xl:flex-row justify-between items-start xl:items-end gap-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-indigo-500/30 bg-indigo-500/10">
              <Activity className="h-3.5 w-3.5 text-emerald-400 animate-pulse" />
              <span className="text-[11px] font-black text-indigo-300 uppercase tracking-[0.25em]">{t('librarian.portal')}</span>
            </div>
            <h1 className="text-3xl xl:text-4xl font-black tracking-tight leading-none">{t('librarian.title')}</h1>
            <p className="text-slate-400 text-sm">{t('librarian.subtitle')}</p>
            <div className="flex flex-wrap gap-3 pt-1">
              {mainStats.map((s) => (
                <div key={s.label} className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10">
                  <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: s.dot }} />
                  <div>
                    <div className="text-[9px] font-black uppercase tracking-widest text-white/40">{s.label}</div>
                    <span className="text-lg font-black leading-none" style={{ color: s.dot }}>{isLoading ? "—" : s.value}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <button onClick={() => navigate("/librarian/catalog")}
            className="h-12 px-8 rounded-2xl font-black gap-2 flex items-center justify-center text-sm flex-shrink-0"
            style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
            <BookMarked className="h-4 w-4" />{t('librarian.catalogBtn')}
          </button>
        </div>
      </div>

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {mainStats.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{isLoading ? "—" : s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {quickInsights.length > 0 && (
        <AIInsightCard prompt={aiPrompt} insights={quickInsights} gradientFrom="#4338ca" gradientTo="#7c3aed" />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          {/* Top Books */}
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                  <TrendingUp className="h-4.5 w-4.5" style={{ color: "hsl(258 76% 50%)" }} />
                </div>
                <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('librarian.topBooks')}</h3>
              </div>
              <Button variant="ghost" className="text-[12px] font-semibold h-8" style={{ color: "hsl(258 76% 50%)" }} onClick={() => navigate("/librarian/reports")}>
                {t('librarian.reports')} <ChevronRight className="ml-1 h-3.5 w-3.5" />
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className="py-3 px-5 text-left text-[10px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{t('librarian.tableBook')}</th>
                    <th className="py-3 text-center text-[10px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{t('librarian.tableLanguage')}</th>
                    <th className="py-3 px-5 text-right text-[10px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{t('librarian.tableDownloads')}</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    Array.from({ length: 3 }).map((_, i) => (
                      <tr key={i}><td colSpan={3} className="px-5 py-2"><div className="h-10 rounded-xl animate-pulse" style={{ background: "hsl(var(--muted))" }} /></td></tr>
                    ))
                  ) : topBooks.length === 0 ? (
                    <tr><td colSpan={3} className="py-8 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('librarian.topBooks')} — 0</td></tr>
                  ) : (
                    topBooks.map((book: any) => (
                      <tr key={book.id} className="cursor-pointer transition-colors" style={{ borderTop: "1px solid hsl(var(--border))" }}
                        onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                        onClick={() => navigate("/librarian/catalog")}>
                        <td className="py-3 px-5">
                          <div className="flex flex-col">
                            <span className="font-semibold text-[13px]" style={{ color: "hsl(var(--foreground))" }}>{book.title}</span>
                            <span className="text-[11px] font-semibold" style={{ color: "hsl(258 76% 50%)" }}>{book.author}</span>
                          </div>
                        </td>
                        <td className="py-3 text-center">
                          <Badge variant="secondary" className="border-none font-black text-[10px] px-2.5 py-0.5 uppercase tracking-widest" style={{ background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }}>
                            {book.language?.toUpperCase()}
                          </Badge>
                        </td>
                        <td className="py-3 px-5 text-right">
                          <span className="font-bold text-[13px]" style={{ color: "hsl(var(--foreground))" }}>{book.downloads_count || 0}</span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* ── Side panel ── */}
        <div className="space-y-3">
          <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <p className="text-[11px] font-semibold uppercase tracking-widest mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>{t('librarian.quickActions')}</p>
            <div className="space-y-1.5">
              {quickLinks.map((l) => (
                <button key={l.path} type="button" onClick={() => navigate(l.path)}
                  className="w-full flex items-center justify-between p-3 rounded-xl transition-colors"
                  style={{ background: "hsl(var(--muted)/0.5)" }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.6)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "hsl(var(--muted)/0.5)"; }}>
                  <div className="flex items-center gap-2.5">
                    <l.icon className="h-4 w-4" style={{ color: "hsl(258 76% 50%)" }} />
                    <span className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{l.label}</span>
                  </div>
                  <ArrowUpRight className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('librarian.recentDownloads')}</h4>
              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                {recentDownloads.length}
              </span>
            </div>
            {isLoading ? (
              <div className="space-y-2">{[1, 2, 3].map((i) => <div key={i} className="h-12 rounded-xl animate-pulse" style={{ background: "hsl(var(--muted))" }} />)}</div>
            ) : recentDownloads.length === 0 ? (
              <p className="text-center py-4 text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>—</p>
            ) : (
              <div className="space-y-2">
                {recentDownloads.map((r: any) => (
                  <div key={r.id} className="flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-colors"
                    style={{ background: "hsl(var(--muted)/0.5)" }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.6)"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = "hsl(var(--muted)/0.5)"; }}
                    onClick={() => navigate("/librarian/readers")}>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                        <BookOpen className="h-3.5 w-3.5" style={{ color: "hsl(258 76% 50%)" }} />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="font-semibold text-[12px] truncate max-w-[130px]" style={{ color: "hsl(var(--foreground))" }}>{r.books?.title}</span>
                        <span className="text-[9.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>{new Date(r.downloaded_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                  </div>
                ))}
              </div>
            )}
            <Button variant="ghost" className="w-full mt-3 text-[12px] font-semibold h-8" style={{ color: "hsl(var(--muted-foreground))" }} onClick={() => navigate("/librarian/readers")}>
              {t('librarian.allDownloads')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
