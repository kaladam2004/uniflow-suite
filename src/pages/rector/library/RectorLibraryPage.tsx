import { useMemo, useState } from "react";
import { BookMarked, Download, Info, Search, Sparkles, FileText } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { useRectorLibraryData } from "./useRectorLibraryData";
import BookDetailDialog, { type BookDetailContent } from "./BookDetailDialog";

const PRIMARY = "hsl(243 75% 59%)";
const GOOD = "hsl(160 84% 30%)", WARN = "hsl(38 92% 40%)", BAD = "hsl(0 84% 48%)";

function StatTile({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl p-3.5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      <p className="text-[10px] font-semibold mb-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</p>
      <p className="text-[19px] font-black leading-none" style={{ color: "hsl(var(--foreground))" }}>{value}</p>
      {hint && <p className="text-[9.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{hint}</p>}
    </div>
  );
}

export default function RectorLibraryPage() {
  const d = useRectorLibraryData();
  const [bookSearch, setBookSearch] = useState("");
  const [detail, setDetail] = useState<BookDetailContent | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const published = d.books.filter(b => b.is_published).length;

  const filteredBooks = useMemo(() => {
    const q = bookSearch.toLowerCase();
    return d.books.filter(b => !q || `${b.title} ${b.author ?? ""}`.toLowerCase().includes(q));
  }, [d.books, bookSearch]);

  const openBook = (b: (typeof d.books)[number]) => {
    const downloads = d.downloadsForBook(b.id);
    setDetail({
      title: b.title,
      author: b.author,
      fileUrl: b.file_url,
      meta: [
        { label: "Забон", value: b.language ?? "—" },
        { label: "Категория", value: b.category?.name_tg ?? "Дигар" },
        { label: "Ҳолат", value: b.is_published ? "Нашршуда" : "Нашрнашуда" },
        { label: "Зеркашӣ", value: b.downloads_count ?? 0 },
      ],
      readers: downloads.map(l => ({ name: `${l.profile?.last_name ?? ""} ${l.profile?.first_name ?? ""}`.trim() || "—", downloadedAt: l.downloaded_at })),
    });
    setDetailOpen(true);
  };

  const openSubmission = (s: (typeof d.submissions)[number]) => {
    setDetail({
      title: s.title,
      author: `${s.teacher?.last_name ?? ""} ${s.teacher?.first_name ?? ""}`.trim() || "—",
      fileUrl: s.file_url,
      meta: [
        { label: "Ҳолат", value: s.status },
        { label: "Санаи пешниҳод", value: new Date(s.created_at).toLocaleDateString("tg-TJ") },
      ],
    });
    setDetailOpen(true);
  };

  const maxDay = Math.max(1, ...d.aiUsageStats.byDay.map(([, c]) => c));

  return (
    <div className="p-6 max-w-[1200px] mx-auto space-y-5 animate-in fade-in duration-500 pb-16">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest mb-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Ректор · Назорат</p>
        <h1 className="text-[22px] font-bold tracking-tight flex items-center gap-2.5" style={{ color: "hsl(var(--foreground))" }}>
          <BookMarked className="h-5 w-5" style={{ color: PRIMARY }} />Маркази китобхона
        </h1>
        <p className="text-[12.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>Феҳрист, пешниҳодҳо, фаъолияти хониш ва AI-и китобхона — идоракунии амалиётӣ дар ихтиёри китобдор мемонад</p>
      </div>

      {d.isLoading ? <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}</div> : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatTile label="Ҳамагӣ китоб" value={d.books.length} hint={`${published} нашршуда`} />
          <StatTile label="Пешниҳоди дар интизор" value={d.submissionStats.pending} />
          <StatTile label="Хонандагони фаъол (30 рӯз)" value={d.readerStats.active30d} />
          <StatTile label="AI муроҷиатҳо (30 рӯз)" value={d.aiUsageStats.calls30d} />
        </div>
      )}

      <Tabs defaultValue="catalog">
        <TabsList className="h-auto p-1.5 gap-1 rounded-xl w-full justify-start flex-wrap" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <TabsTrigger value="catalog" className="px-4 py-2 rounded-lg text-[12.5px] font-semibold data-[state=active]:shadow-sm">Феҳрист<span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: PRIMARY + "18", color: PRIMARY }}>{d.books.length}</span></TabsTrigger>
          <TabsTrigger value="submissions" className="px-4 py-2 rounded-lg text-[12.5px] font-semibold data-[state=active]:shadow-sm">Пешниҳодҳо<span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: PRIMARY + "18", color: PRIMARY }}>{d.submissions.length}</span></TabsTrigger>
          <TabsTrigger value="activity" className="px-4 py-2 rounded-lg text-[12.5px] font-semibold data-[state=active]:shadow-sm">Фаъолият</TabsTrigger>
          <TabsTrigger value="ai" className="px-4 py-2 rounded-lg text-[12.5px] font-semibold data-[state=active]:shadow-sm">AI Китобхона</TabsTrigger>
        </TabsList>

        <TabsContent value="catalog" className="mt-5 space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {d.categoryBreakdown.map(([cat, count]) => (
              <div key={cat} className="flex items-center justify-between px-3 py-2 rounded-lg" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
                <span className="text-[11.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{cat}</span>
                <span className="text-[11px] font-bold" style={{ color: PRIMARY }}>{count}</span>
              </div>
            ))}
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input value={bookSearch} onChange={e => setBookSearch(e.target.value)} placeholder="Ҷустуҷӯи китоб ё муаллиф..." className="w-full h-9 pl-8 pr-3 rounded-lg text-[12.5px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
          </div>
          <div className="rounded-xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
            <div className="max-h-[480px] overflow-y-auto">
              {filteredBooks.length === 0 ? <p className="text-center py-10 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Китоб ёфт нашуд</p> : filteredBooks.map((b, i) => (
                <button key={b.id} onClick={() => openBook(b)} className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-[hsl(var(--accent)/0.4)] transition-colors" style={{ borderTop: i > 0 ? "1px solid hsl(var(--border)/0.5)" : "none" }}>
                  <FileText className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{b.title}</p>
                    <p className="text-[10.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{b.author ?? "—"} · {b.category?.name_tg ?? "Дигар"}</p>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md flex-shrink-0" style={{ background: "hsl(var(--muted)/0.8)", color: "hsl(var(--muted-foreground))" }}>{b.downloads_count ?? 0} зеркашӣ</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md flex-shrink-0" style={{ background: b.is_published ? GOOD + "18" : WARN + "18", color: b.is_published ? GOOD : WARN }}>{b.is_published ? "Фаъол" : "Ғайрифаъол"}</span>
                </button>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="submissions" className="mt-5 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <StatTile label="Дар интизор" value={d.submissionStats.pending} />
            <StatTile label="Тасдиқшуда" value={d.submissionStats.approved} />
            <StatTile label="Радшуда" value={d.submissionStats.rejected} />
          </div>
          <div className="rounded-xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
            <div className="max-h-[420px] overflow-y-auto">
              {d.submissions.length === 0 ? <p className="text-center py-10 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Пешниҳод нест</p> : d.submissions.map((s, i) => {
                const tone = s.status === "approved" ? GOOD : s.status === "rejected" ? BAD : WARN;
                const name = `${s.teacher?.last_name ?? ""} ${s.teacher?.first_name ?? ""}`.trim() || "—";
                return (
                  <button key={s.id} onClick={() => openSubmission(s)} className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-[hsl(var(--accent)/0.4)] transition-colors" style={{ borderTop: i > 0 ? "1px solid hsl(var(--border)/0.5)" : "none" }}>
                    <div className="min-w-0 flex-1">
                      <p className="text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{s.title}</p>
                      <p className="text-[10.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{name} · {new Date(s.created_at).toLocaleDateString("tg-TJ")}</p>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md flex-shrink-0" style={{ background: tone + "18", color: tone }}>{s.status}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="activity" className="mt-5 space-y-4">
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl" style={{ background: PRIMARY + "0d", border: `1px solid ${PRIMARY}33` }}>
            <Info className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" style={{ color: PRIMARY }} />
            <p className="text-[11px]" style={{ color: "hsl(var(--foreground))" }}>Ин рӯйхати зеркашии PDF-китобҳост, на амонати ҷисмонии китоб — системаи амонати ҷисмонӣ дар SMART UMS ҳанӯз вуҷуд надорад.</p>
          </div>
          <div className="rounded-xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
            <div className="max-h-[420px] overflow-y-auto">
              {d.downloadLogs.length === 0 ? <p className="text-center py-10 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Зеркашӣ сабт нашудааст</p> : d.downloadLogs.slice(0, 100).map((l, i) => {
                const name = `${l.profile?.last_name ?? ""} ${l.profile?.first_name ?? ""}`.trim() || "—";
                return (
                  <div key={l.id} className="flex items-center gap-3 px-4 py-2.5" style={{ borderTop: i > 0 ? "1px solid hsl(var(--border)/0.5)" : "none" }}>
                    <Download className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{l.book?.title ?? "—"}</p>
                      <p className="text-[10.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{name}</p>
                    </div>
                    <span className="text-[10px] flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>{new Date(l.downloaded_at).toLocaleDateString("tg-TJ")}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="ai" className="mt-5 space-y-4">
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl" style={{ background: PRIMARY + "0d", border: `1px solid ${PRIMARY}33` }}>
            <Sparkles className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" style={{ color: PRIMARY }} />
            <p className="text-[11px]" style={{ color: "hsl(var(--foreground))" }}>
              Ин маълумоти воқеии истифодаи ёрдамчии AI-и китобхонаст (library-chat). Агар рақамҳо паст бошанд, ин воқеан истифодаи ками донишҷӯёнро инъикос мекунад, на хатогии система.
            </p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatTile label="Ҳамагӣ муроҷиат" value={d.aiUsageStats.totalCalls} />
            <StatTile label="Корбарони беназир" value={d.aiUsageStats.uniqueUsers} />
            <StatTile label="Токенҳои истифодашуда" value={d.aiUsageStats.tokensUsed.toLocaleString("tg-TJ")} />
            <StatTile label="Муваффақ / Хато" value={`${d.aiUsageStats.success} / ${d.aiUsageStats.failed}`} />
          </div>
          {d.aiUsageStats.byDay.length === 0 ? (
            <p className="text-center py-10 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Дар 30 рӯзи охир муроҷиат ба AI-и китобхона сабт нашудааст</p>
          ) : (
            <div className="rounded-xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <p className="text-[11px] font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>Тамоюли 30 рӯз</p>
              <div className="flex items-end gap-1 h-24">
                {d.aiUsageStats.byDay.map(([day, count]) => (
                  <div key={day} title={`${day}: ${count}`} className="flex-1 rounded-t" style={{ height: `${Math.max(4, (count / maxDay) * 96)}px`, background: PRIMARY + "88" }} />
                ))}
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <BookDetailDialog open={detailOpen} onOpenChange={setDetailOpen} content={detail} />
    </div>
  );
}
