import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  BookMarked, Download, Inbox, Users, Sparkles, ChevronRight,
  Globe, Layers, TrendingUp, Clock,
} from "lucide-react";
import { SmartCard, SmartStatCard, SmartTable, SmartBadge } from "@/components/smart";

export default function LibrarianDashboard() {
  const { data: stats } = useQuery({
    queryKey: ["librarian-overview"],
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
    queryKey: ["librarian-top-books"],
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
    queryKey: ["librarian-recent-dl"],
    queryFn: async () => {
      const { data } = await supabase
        .from("book_download_logs")
        .select("id, downloaded_at, books(title, author)")
        .order("downloaded_at", { ascending: false })
        .limit(6);
      return data ?? [];
    },
  });

  return (
    <div className="space-y-5">
      {/* Hero */}
      <div className="smart-card relative overflow-hidden bg-gradient-to-r from-secondary to-secondary/80 text-secondary-foreground">
        <div className="relative z-10 p-6 flex items-center justify-between gap-4 flex-wrap">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider opacity-80">
              <Sparkles className="h-3.5 w-3.5" />
              Китобхона · Панели асосӣ
            </div>
            <h2 className="mt-1 text-2xl font-bold">Хуш омадед ба китобхонаи рақамӣ</h2>
            <p className="text-sm opacity-80 mt-1">
              Идоракунии каталог, фиристодаҳои омӯзгорон ва аналитикаи зеркашӣ
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/librarian/catalog" className="smart-pill bg-background/10 hover:bg-background/20 text-secondary-foreground border-background/20">
              <BookMarked className="h-3.5 w-3.5 mr-1" /> Каталог
            </Link>
            <Link to="/librarian/submissions" className="smart-pill bg-background/10 hover:bg-background/20 text-secondary-foreground border-background/20">
              <Inbox className="h-3.5 w-3.5 mr-1" /> Фиристодаҳо
              {stats?.pendingSubs ? <span className="ml-1.5 rounded-full bg-accent text-accent-foreground text-[10px] px-1.5">{stats.pendingSubs}</span> : null}
            </Link>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SmartStatCard label="Ҳамаи китобҳо" value={stats?.totalBooks ?? "—"} icon={BookMarked} tone="blue" />
        <SmartStatCard label="Зеркашӣ — 30 рӯз" value={stats?.downloads30 ?? "—"} icon={Download} tone="green"
          delta={{ value: `${stats?.totalDownloads ?? 0} ҳамагӣ`, direction: "up" }} />
        <SmartStatCard label="Хонандагони фаъол" value={stats?.uniqueReaders ?? "—"} icon={Users} tone="violet" />
        <SmartStatCard label="Фиристодаҳои нав" value={stats?.pendingSubs ?? "—"} icon={Inbox} tone="amber" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Top books */}
        <SmartCard
          title="Топ-5 китоби сербоздид"
          number="01"
          className="lg:col-span-2"
          action={
            <Link to="/librarian/reports" className="text-xs font-semibold text-[hsl(var(--sm-blue))] hover:underline inline-flex items-center">
              Ҳама гузоришҳо <ChevronRight className="h-3 w-3" />
            </Link>
          }
        >
          <SmartTable
            rows={topBooks as any[]}
            rowKey={(r) => r.id}
            emptyMessage="Ҳоло зеркашӣ нашудааст"
            columns={[
              { key: "n", header: "№", width: "40px", render: (_r, i) => <span className="text-[hsl(var(--sm-text-muted))]">{i + 1}</span> },
              { key: "title", header: "Унвон", render: (r: any) => <span className="font-medium">{r.title}</span> },
              { key: "author", header: "Муаллиф", render: (r: any) => r.author || "—" },
              { key: "lang", header: "Забон", width: "70px", render: (r: any) => <SmartBadge variant="info">{(r.language || "tg").toUpperCase()}</SmartBadge> },
              { key: "dl", header: "Зеркашӣ", numeric: true, width: "100px", render: (r: any) => <strong>{r.downloads_count ?? 0}</strong> },
            ]}
          />
        </SmartCard>

        {/* Languages */}
        <SmartCard title="Аз рӯи забон" number="02">
          <div className="space-y-2.5">
            {stats?.languages && Object.keys(stats.languages).length > 0 ? (
              Object.entries(stats.languages).map(([lang, count]) => {
                const total = stats.totalBooks || 1;
                const pct = Math.round(((count as number) / total) * 100);
                const labels: Record<string, string> = { tg: "Тоҷикӣ", ru: "Русӣ", en: "Англисӣ" };
                return (
                  <div key={lang}>
                    <div className="flex justify-between text-[12.5px] mb-1">
                      <span className="text-[hsl(var(--sm-text))]">
                        <Globe className="inline h-3 w-3 mr-1 text-[hsl(var(--sm-text-muted))]" />
                        {labels[lang] || lang.toUpperCase()}
                      </span>
                      <span className="font-semibold">{count as number} · {pct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[hsl(var(--sm-blue-soft))] overflow-hidden">
                      <div className="h-full bg-[hsl(var(--sm-blue))]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-[12.5px] text-[hsl(var(--sm-text-muted))]">Маълумот нест</p>
            )}
          </div>
          <div className="mt-4 pt-3 border-t border-[hsl(var(--sm-border))] flex items-center justify-between text-[12px] text-[hsl(var(--sm-text-muted))]">
            <span><Layers className="inline h-3 w-3 mr-1" /> Категорияҳо</span>
            <strong className="text-[hsl(var(--sm-text))]">{stats?.categories ?? 0}</strong>
          </div>
        </SmartCard>
      </div>

      {/* Recent downloads */}
      <SmartCard
        title="Зеркашиҳои охирин"
        number="03"
        action={
          <Link to="/librarian/readers" className="text-xs font-semibold text-[hsl(var(--sm-blue))] hover:underline inline-flex items-center">
            Хонандагон <ChevronRight className="h-3 w-3" />
          </Link>
        }
      >
        {recentDownloads.length === 0 ? (
          <p className="text-[12.5px] text-[hsl(var(--sm-text-muted))] text-center py-6">Ҳоло зеркашӣ ба қайд гирифта нашудааст</p>
        ) : (
          <ul className="divide-y divide-[hsl(var(--sm-border))]">
            {(recentDownloads as any[]).map((r) => (
              <li key={r.id} className="py-2.5 flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg bg-[hsl(var(--sm-green-soft))] text-[hsl(var(--sm-green))] flex items-center justify-center">
                  <Download className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-medium truncate">{r.books?.title || "—"}</div>
                  <div className="text-[11.5px] text-[hsl(var(--sm-text-muted))] truncate">{r.books?.author || "Муаллиф номаълум"}</div>
                </div>
                <span className="text-[11.5px] text-[hsl(var(--sm-text-muted))] inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" /> {new Date(r.downloaded_at).toLocaleString("tg-TJ", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </SmartCard>
    </div>
  );
}
