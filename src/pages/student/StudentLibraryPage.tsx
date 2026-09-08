// Academic e-library catalogue: real books from official sources with chapters,
// page-level citations and a PDF reader. No mock data — everything comes from the database.
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { BookOpen, Search, ExternalLink, Sparkles, FileText, Library, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

interface BookRow {
  id: string;
  title: string;
  author: string | null;
  language: string | null;
  subject: string | null;
  grade_level: string | null;
  pages: number | null;
  chunks_count: number | null;
  ingestion_status: string | null;
  file_url: string | null;
  source_name: string | null;
  source_url: string | null;
  license: string | null;
  description: string | null;
}
interface ChapterRow { id: string; chapter_index: number; title: string; start_page: number | null; end_page: number | null }

const LANG: Record<string, string> = { tg: "Тоҷикӣ", ru: "Русӣ", en: "Англисӣ" };

export default function StudentLibraryPage() {
  const [q, setQ] = useState("");
  const [subject, setSubject] = useState("all");
  const [grade, setGrade] = useState("all");
  const [onlyAi, setOnlyAi] = useState(false);
  const [active, setActive] = useState<BookRow | null>(null);

  const { data: books = [], isLoading } = useQuery({
    queryKey: ["slp-books"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("books")
        .select("id, title, author, language, subject, grade_level, pages, chunks_count, ingestion_status, file_url, source_name, source_url, license, description")
        .eq("is_published", true)
        .is("deleted_at", null)
        .order("subject", { ascending: true })
        .order("title", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as BookRow[];
    },
  });

  const { data: sources = [] } = useQuery({
    queryKey: ["slp-sources"],
    queryFn: async () => (await supabase.from("library_sources").select("id, name, url, organization, access_type").eq("is_active", true).order("name")).data ?? [],
  });

  const { data: chapters = [], isLoading: loadingChapters } = useQuery({
    queryKey: ["slp-chapters", active?.id],
    enabled: !!active?.id,
    queryFn: async () => {
      const { data } = await supabase.from("book_chapters").select("id, chapter_index, title, start_page, end_page").eq("book_id", active!.id).order("chapter_index");
      return (data ?? []) as unknown as ChapterRow[];
    },
  });

  const subjects = useMemo(() => [...new Set(books.map((b) => b.subject).filter(Boolean))] as string[], [books]);
  const grades = useMemo(() => [...new Set(books.map((b) => b.grade_level).filter(Boolean))] as string[], [books]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return books.filter((b) =>
      (!s || [b.title, b.author, b.subject, b.description].filter(Boolean).join(" ").toLowerCase().includes(s)) &&
      (subject === "all" || b.subject === subject) &&
      (grade === "all" || b.grade_level === grade) &&
      (!onlyAi || (b.chunks_count ?? 0) > 0)
    );
  }, [books, q, subject, grade, onlyAi]);

  const aiReady = books.filter((b) => (b.chunks_count ?? 0) > 0).length;
  const totalChunks = books.reduce((s, b) => s + (b.chunks_count ?? 0), 0);

  return (
    <div className="space-y-5 max-w-7xl">
      {/* Header */}
      <div className="flex items-center gap-3 nx-fade-up">
        <div className="w-11 h-11 rounded-2xl nx-accent-cyan flex items-center justify-center">
          <Library className="h-5 w-5" />
        </div>
        <div>
          <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Китобхонаи академии электронӣ</p>
          <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            Китобҳои дарсӣ бо забони тоҷикӣ аз манбаъҳои расмӣ — бо боб, саҳифа ва иқтибос барои AI
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Китобҳо", value: books.length, icon: BookOpen, accent: "nx-accent-indigo" },
          { label: "Барои AI омода", value: aiReady, icon: Sparkles, accent: "nx-accent-violet" },
          { label: "Порчаҳои матн", value: totalChunks.toLocaleString("ru-RU"), icon: FileText, accent: "nx-accent-emerald" },
          { label: "Манбаъҳои расмӣ", value: sources.length, icon: ShieldCheck, accent: "nx-accent-amber" },
        ].map((s, i) => (
          <div key={s.label} className="nx-card nx-stat p-5 nx-fade-up" style={{ animationDelay: `${i * 50}ms` }}>
            <div className={cn("nx-stat-icon mb-2", s.accent)}><s.icon className="h-4 w-4" /></div>
            <div className="nx-stat-value mb-1">{s.value}</div>
            <div className="nx-stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center nx-fade-up">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: "hsl(var(--nx-t4))" }} />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ҷустуҷӯи китоб, муаллиф, фан..." className="pl-9" />
        </div>
        <Select value={subject} onValueChange={setSubject}>
          <SelectTrigger className="w-[170px]"><SelectValue placeholder="Фан" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Ҳамаи фанҳо</SelectItem>
            {subjects.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={grade} onValueChange={setGrade}>
          <SelectTrigger className="w-[150px]"><SelectValue placeholder="Сатҳ" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Ҳамаи сатҳҳо</SelectItem>
            {grades.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}
          </SelectContent>
        </Select>
        <button
          onClick={() => setOnlyAi((v) => !v)}
          className={cn("nx-badge", onlyAi ? "nx-badge-indigo" : "")}
          style={!onlyAi ? { background: "hsl(var(--nx-overlay) / 0.6)", color: "hsl(var(--nx-t3))" } : {}}
        >
          Танҳо AI-омода
        </button>
        <Link to="/student/library/chat" className="nx-badge nx-badge-indigo gap-1.5" style={{ background: "var(--gradient-primary)", color: "white" }}>
          <Sparkles className="h-3.5 w-3.5" /> Сӯҳбат бо китобҳо
        </Link>
      </div>

      {/* Book grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="nx-card h-32 animate-pulse" style={{ background: "hsl(var(--nx-overlay) / 0.5)" }} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="nx-card p-14 flex flex-col items-center justify-center gap-3 nx-fade-up">
          <BookOpen className="h-10 w-10 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
          <p className="text-sm font-semibold" style={{ color: "hsl(var(--nx-t2))" }}>Китобе мувофиқи ҷустуҷӯ ёфт нашуд</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filtered.map((b, i) => (
            <button
              key={b.id}
              onClick={() => setActive(b)}
              className="nx-card nx-card-lift text-left p-4 nx-fade-up"
              style={{ animationDelay: `${i * 30}ms` }}
            >
              <div className="flex items-start gap-2">
                <BookOpen className="h-4 w-4 mt-0.5 shrink-0" style={{ color: "hsl(var(--nx-indigo))" }} />
                <div className="min-w-0">
                  <p className="font-bold text-[13px] truncate" style={{ color: "hsl(var(--nx-t1))" }}>{b.title}</p>
                  <p className="text-[11px] truncate" style={{ color: "hsl(var(--nx-t4))" }}>
                    {b.author ?? "Муаллиф номаълум"} · {LANG[b.language ?? "tg"] ?? b.language}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-3">
                {b.subject && <span className="nx-badge nx-badge-indigo">{b.subject}</span>}
                {b.grade_level && <span className="nx-badge nx-badge-indigo">{b.grade_level}</span>}
                {b.pages ? <span className="nx-badge nx-badge-indigo">{b.pages} саҳ.</span> : null}
                {(b.chunks_count ?? 0) > 0
                  ? <span className="nx-badge nx-badge-emerald">AI: {b.chunks_count} порча</span>
                  : <span className="nx-badge nx-badge-amber">Дар навбати индексатсия</span>}
              </div>
              {b.source_name && <p className="text-[10px] mt-2 truncate" style={{ color: "hsl(var(--nx-t4))" }}>Манбаъ: {b.source_name}</p>}
            </button>
          ))}
        </div>
      )}

      {/* Official sources */}
      <div className="nx-card p-5 nx-fade-up">
        <p className="text-[13px] font-bold mb-3" style={{ color: "hsl(var(--nx-t1))" }}>Манбаъҳои расмии электронии Тоҷикистон</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {sources.map((s: any) => (
            <a
              key={s.id} href={s.url} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-2 text-[12px] rounded-xl px-3 py-2.5"
              style={{ background: "hsl(var(--nx-overlay) / 0.5)", color: "hsl(var(--nx-t2))" }}
            >
              <ExternalLink className="h-3 w-3 shrink-0" />
              <span className="truncate">{s.name}</span>
              <span className="ml-auto text-[10px] shrink-0" style={{ color: "hsl(var(--nx-t4))" }}>
                {s.access_type === "open_pdf" ? "PDF-и кушода" : s.access_type === "registration_required" ? "Бақайдгирӣ лозим" : "Танҳо каталог"}
              </span>
            </a>
          ))}
        </div>
      </div>

      <Dialog open={!!active} onOpenChange={(o) => !o && setActive(null)}>
        <DialogContent className="max-w-3xl max-h-[88vh] overflow-y-auto">
          <DialogTitle className="text-base">{active?.title}</DialogTitle>
          {active && (
            <div className="space-y-4">
              <div className="text-xs space-y-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                <p>Муаллиф: {active.author ?? "—"} · Забон: {LANG[active.language ?? "tg"] ?? active.language} · Саҳифаҳо: {active.pages ?? "—"}</p>
                {active.source_name && (
                  <p>
                    Манбаъ:{" "}
                    {active.source_url
                      ? <a className="underline" href={active.source_url} target="_blank" rel="noopener noreferrer">{active.source_name}</a>
                      : active.source_name}
                  </p>
                )}
                {active.license && <p>Иҷозатнома: {active.license}</p>}
              </div>

              <div className="flex flex-wrap gap-2">
                {active.file_url && (
                  <a href={active.file_url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold rounded-lg px-3 py-2" style={{ background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}>
                    Кушодани PDF
                  </a>
                )}
                <Link to="/student/library/chat" className="text-xs font-semibold rounded-lg px-3 py-2 border" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>
                  Пурсидан аз AI
                </Link>
              </div>

              {active.file_url && (
                <iframe title={active.title} src={active.file_url} className="w-full rounded-lg border" style={{ height: 420, borderColor: "hsl(var(--border))" }} />
              )}

              <div>
                <p className="text-sm font-bold mb-2" style={{ color: "hsl(var(--foreground))" }}>Бобҳо</p>
                {loadingChapters ? (
                  <div className="h-20 rounded-lg animate-pulse" style={{ background: "hsl(var(--muted))" }} />
                ) : chapters.length === 0 ? (
                  <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>Бобҳо ҳанӯз индексатсия нашудаанд</p>
                ) : (
                  <div className="space-y-1">
                    {chapters.map((c) => (
                      <a
                        key={c.id}
                        href={active.file_url ? `${active.file_url}#page=${c.start_page ?? 1}` : undefined}
                        target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-2 text-xs rounded-lg px-3 py-2"
                        style={{ background: "hsl(var(--muted))", color: "hsl(var(--foreground))" }}
                      >
                        <span className="font-semibold shrink-0">{c.chapter_index}.</span>
                        <span className="truncate">{c.title}</span>
                        <span className="ml-auto shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>
                          саҳ. {c.start_page ?? "—"}{c.end_page ? `–${c.end_page}` : ""}
                        </span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
