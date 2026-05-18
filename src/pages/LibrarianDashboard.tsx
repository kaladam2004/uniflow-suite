import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  BookMarked, Download, Inbox, Users, Sparkles, ChevronRight,
  Globe, Layers, TrendingUp, Clock, ArrowUpRight, Zap, History,
  BookOpen, Target, Star, Activity, LayoutDashboard
} from "lucide-react";
import { motion } from "framer-motion";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";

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
    { label: t('librarian.statBooks'), value: stats?.totalBooks ?? 0, icon: BookMarked, color: "blue", sub: t('librarian.statBooksSub') },
    { label: t('librarian.statDownloads'), value: stats?.downloads30 ?? 0, icon: Download, color: "violet", sub: t('librarian.statDownloadsSub') },
    { label: t('librarian.statReaders'), value: stats?.uniqueReaders ?? 0, icon: Users, color: "emerald", sub: t('librarian.statReadersSub') },
    { label: t('librarian.statSubmissions'), value: stats?.pendingSubs ?? 0, icon: Inbox, color: "rose", sub: t('librarian.statSubmissionsSub') },
  ];

  return (
    <div className="space-y-10 pb-20 animate-in fade-in duration-700">
      {/* ── Header ─────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
             <div className="h-1 w-10 bg-primary rounded-full" />
             <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">{t('librarian.portal')}</span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">
            {t('librarian.title')}
          </h1>
          <div className="flex items-center gap-3 text-slate-400 font-bold text-lg">
             <span className="px-3 py-1 bg-slate-100 rounded-lg text-slate-600 text-xs font-black uppercase tracking-widest">{t('librarian.analytics')}</span>
             <span className="truncate max-w-[400px]">{t('librarian.subtitle')}</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
           <Button asChild className="h-14 px-8 rounded-2xl premium-shadow font-black gap-3 text-sm">
             <Link to="/librarian/catalog">
                <BookMarked className="h-5 w-5" />
                {t('librarian.catalogBtn')}
             </Link>
           </Button>
        </div>
      </div>

      {/* ── Stats ──────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {mainStats.map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
             <PremiumCard className="p-6 h-48 flex flex-col justify-between group hover:shadow-2xl transition-all border-none">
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
                   <h3 className="text-4xl font-black text-slate-900 leading-none">
                      {isLoading ? <Skeleton className="h-10 w-20" /> : s.value}
                   </h3>
                   <div className="mt-2 flex items-center justify-between">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{s.label}</span>
                      <span className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter">{s.sub}</span>
                   </div>
                </div>
             </PremiumCard>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          {/* Top Books */}
          <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
             <div className="p-8 border-b bg-white/50 backdrop-blur-sm flex items-center justify-between">
                <div className="flex items-center gap-4">
                   <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                      <TrendingUp className="h-5 w-5" />
                   </div>
                   <h3 className="text-xl font-black tracking-tight">{t('librarian.topBooks')}</h3>
                </div>
                <Button variant="ghost" asChild className="font-black text-xs uppercase tracking-widest text-primary hover:bg-primary/5 px-6 rounded-xl">
                   <Link to="/librarian/reports">{t('librarian.reports')} <ChevronRight className="ml-2 h-4 w-4" /></Link>
                </Button>
             </div>
             <div className="overflow-x-auto">
                <table className="w-full">
                   <thead>
                      <tr className="bg-slate-50/50">
                         <th className="py-5 px-8 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">{t('librarian.tableBook')}</th>
                         <th className="py-5 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">{t('librarian.tableLanguage')}</th>
                         <th className="py-5 px-8 text-right text-[10px] font-black uppercase tracking-widest text-slate-400">{t('librarian.tableDownloads')}</th>
                      </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-50">
                      {topBooks.map((book: any) => (
                         <tr key={book.id} className="group hover:bg-slate-50/80 transition-all cursor-pointer" onClick={() => navigate("/librarian/catalog")}>
                            <td className="py-5 px-8">
                               <div className="flex flex-col">
                                  <span className="font-bold text-slate-800 text-sm group-hover:text-primary transition-colors">{book.title}</span>
                                  <span className="text-xs font-black text-primary/60">{book.author}</span>
                               </div>
                            </td>
                            <td className="py-5 text-center">
                               <Badge variant="secondary" className="border-none font-black text-[10px] px-3 py-1 uppercase tracking-widest bg-blue-50 text-blue-600">
                                  {book.language?.toUpperCase()}
                               </Badge>
                            </td>
                            <td className="py-5 px-8 text-right">
                               <span className="font-black text-slate-900">{book.downloads_count || 0}</span>
                            </td>
                         </tr>
                      ))}
                   </tbody>
                </table>
             </div>
          </PremiumCard>

          {/* Librarian Actions Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
             <PremiumCard className="p-8 border-none shadow-xl bg-slate-900 text-white overflow-hidden relative group">
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-3xl" />
                <div className="relative z-10 space-y-6">
                   <div className="flex items-center gap-4">
                      <div className="p-3 bg-white/10 rounded-2xl">
                         <Target className="h-6 w-6 text-primary" />
                      </div>
                      <h4 className="text-xl font-black">{t('librarian.aiCatalogTitle')}</h4>
                   </div>
                   <p className="text-white/60 text-sm leading-relaxed">
                      {t('librarian.aiCatalogDesc')}
                   </p>
                   <Button variant="outline" className="w-full border-white/10 hover:bg-white/10 text-white font-black rounded-xl">{t('librarian.viewBtn')}</Button>
                </div>
             </PremiumCard>

             <PremiumCard className="p-8 border-none shadow-xl bg-primary text-white overflow-hidden relative group">
                <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/10 rounded-full blur-3xl" />
                <div className="relative z-10 space-y-6">
                   <div className="flex items-center gap-4">
                      <div className="p-3 bg-white/10 rounded-2xl">
                         <Sparkles className="h-6 w-6 text-white" />
                      </div>
                      <h4 className="text-xl font-black">{t('librarian.insightsTitle')}</h4>
                   </div>
                   <p className="text-white/80 text-sm leading-relaxed">
                      {t('librarian.insightsDesc')}
                   </p>
                   <Button className="w-full bg-white text-primary hover:bg-white/90 font-black rounded-xl">{t('librarian.analysisBtn')}</Button>
                </div>
             </PremiumCard>
          </div>
        </div>

        {/* ── Side panel ─────────────────────────────────────── */}
        <div className="space-y-8">
           <PremiumCard className="p-8 border-none shadow-2xl space-y-8">
              <div className="flex items-center gap-4">
                 <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
                    <Zap className="h-5 w-5" />
                 </div>
                 <h3 className="text-xl font-black tracking-tight">{t('librarian.quickActions')}</h3>
              </div>
              <div className="space-y-3">
                 <QuickLink label={t('librarian.catalogLink')} icon={BookMarked} href="/librarian/catalog" color="blue" />
                 <QuickLink label={t('librarian.submissionsLink')} icon={Inbox} href="/librarian/submissions" color="violet" />
                 <QuickLink label={t('librarian.downloadsLink')} icon={Download} href="/librarian/loans" color="emerald" />
                 <QuickLink label={t('librarian.readersLink')} icon={Users} href="/librarian/readers" color="rose" />
                 <QuickLink label={t('librarian.reportsLink')} icon={TrendingUp} href="/librarian/reports" color="amber" />
                 <QuickLink label={t('librarian.settingsLink')} icon={History} href="/librarian/settings" color="slate" />
              </div>
           </PremiumCard>

           <PremiumCard className="p-8 border-none shadow-2xl bg-gradient-to-br from-indigo-50 to-white">
              <div className="flex items-center justify-between mb-6">
                 <h4 className="font-black text-slate-900">{t('librarian.recentDownloads')}</h4>
                 <Badge className="bg-primary text-white rounded-lg font-black">{recentDownloads.length}</Badge>
              </div>
              <div className="space-y-4">
                 {isLoading ? (
                   Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)
                 ) : (
                   recentDownloads.map((r: any) => (
                     <div key={r.id} className="flex items-center justify-between p-3 rounded-xl hover:bg-white transition-all group cursor-pointer border border-transparent hover:border-slate-100 hover:shadow-sm" onClick={() => navigate("/librarian/readers")}>
                        <div className="flex items-center gap-3">
                           <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                              <Download className="h-4 w-4" />
                           </div>
                           <div className="flex flex-col">
                             <span className="font-bold text-xs text-slate-700 truncate max-w-[120px]">{r.books?.title}</span>
                             <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{new Date(r.downloaded_at).toLocaleDateString()}</span>
                           </div>
                        </div>
                        <ArrowUpRight className="h-3 w-3 text-slate-300 group-hover:text-primary" />
                     </div>
                   ))
                 )}
              </div>
              <Button variant="ghost" className="w-full mt-6 font-black text-xs uppercase tracking-widest text-slate-400 hover:text-primary" onClick={() => navigate("/librarian/readers")}>
                 {t('librarian.allDownloads')}
              </Button>
           </PremiumCard>
        </div>
      </div>
    </div>
  );
}

function QuickLink({ label, icon: Icon, href, color }: any) {
  return (
    <Link
      to={href}
      className="w-full flex items-center justify-between p-4 rounded-2xl bg-slate-50 hover:bg-white hover:shadow-xl hover:shadow-slate-200/50 transition-all group border border-transparent hover:border-slate-100"
    >
      <div className="flex items-center gap-4">
        <div className={cn(
          "w-10 h-10 rounded-xl flex items-center justify-center transition-colors",
          color === "blue" ? "bg-blue-50 text-blue-600" :
          color === "violet" ? "bg-violet-50 text-violet-600" :
          color === "emerald" ? "bg-emerald-50 text-emerald-600" :
          color === "rose" ? "bg-rose-50 text-rose-600" :
          color === "amber" ? "bg-amber-50 text-amber-600" :
          "bg-slate-100 text-slate-600"
        )}>
          <Icon className="h-5 w-5" />
        </div>
        <span className="text-sm font-black text-slate-700">{label}</span>
      </div>
      <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-primary transition-colors" />
    </Link>
  );
}
