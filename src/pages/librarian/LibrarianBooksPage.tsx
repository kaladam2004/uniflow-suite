import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Loader2, Upload, Sparkles, FileText, Trash2, RefreshCw, BookOpen, Brain, Check } from "lucide-react";
import { confirmDialog } from "@/lib/confirmDialog";

interface Book {
  id: string;
  title: string;
  author: string | null;
  language: string;
  ingestion_status: string;
  chunks_count: number;
  source_filename: string | null;
  parsed_at: string | null;
  created_at: string;
  is_published: boolean;
}

export default function LibrarianBooksPage() {
  const qc = useQueryClient();
  const [openUpload, setOpenUpload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [ingestingId, setIngestingId] = useState<string | null>(null);

  // Form state
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [language, setLanguage] = useState("tg");
  const [file, setFile] = useState<File | null>(null);
  const [pasteText, setPasteText] = useState("");
  const [mode, setMode] = useState<"file" | "text">("file");

  const { data: books, isLoading } = useQuery({
    queryKey: ["librarian-books"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("books")
        .select("id, title, author, language, ingestion_status, chunks_count, source_filename, parsed_at, created_at, is_published")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data as Book[];
    },
  });

  const resetForm = () => {
    setTitle(""); setAuthor(""); setLanguage("tg"); setFile(null); setPasteText(""); setMode("file");
  };

  const handleUpload = async () => {
    if (!title.trim()) return toast.error("Номи китоб лозим аст");
    if (mode === "file" && !file) return toast.error("Файл интихоб кунед");
    if (mode === "text" && pasteText.trim().length < 100) return toast.error("Матн хеле кӯтоҳ аст (>100 сим)");

    setUploading(true);
    try {
      // 1. Insert book row
      const { data: { user } } = await supabase.auth.getUser();
      const { data: book, error: insErr } = await supabase
        .from("books")
        .insert({
          title: title.trim(),
          author: author.trim() || null,
          language,
          ingestion_status: "pending",
          uploaded_by: user?.id,
          source_filename: file?.name ?? "pasted-text",
        })
        .select()
        .single();
      if (insErr) throw insErr;

      let storagePath: string | undefined;
      let rawText: string | undefined;

      // 2. Upload file (if file mode)
      if (mode === "file" && file) {
        const ext = file.name.split(".").pop()?.toLowerCase();
        if (ext !== "pdf" && ext !== "docx") {
          throw new Error("Танҳо PDF ва DOCX дастгирӣ мешавад");
        }
        storagePath = `${book.id}/book.${ext}`;
        const { error: upErr } = await supabase.storage.from("book-files").upload(storagePath, file, { upsert: true });
        if (upErr) throw upErr;
      } else {
        rawText = pasteText;
      }

      // 3. Trigger ingestion
      const { error: fnErr } = await supabase.functions.invoke("library-ingest", {
        body: { book_id: book.id, storage_path: storagePath, raw_text: rawText },
      });
      if (fnErr) throw fnErr;

      toast.success("Китоб бомуваффақият бор шуд ва коркард шуд");
      resetForm();
      setOpenUpload(false);
      qc.invalidateQueries({ queryKey: ["librarian-books"] });
    } catch (e: any) {
      toast.error(e.message ?? "Хато");
    } finally {
      setUploading(false);
    }
  };

  const reingest = async (bookId: string) => {
    setIngestingId(bookId);
    try {
      // Find storage path
      const { data: files } = await supabase.storage.from("book-files").list(bookId);
      const f = files?.[0];
      if (!f) {
        toast.error("Файл дар storage ёфт нашуд");
        return;
      }
      const { error } = await supabase.functions.invoke("library-ingest", {
        body: { book_id: bookId, storage_path: `${bookId}/${f.name}` },
      });
      if (error) throw error;
      toast.success("Коркарди такрорӣ оғоз шуд");
      qc.invalidateQueries({ queryKey: ["librarian-books"] });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setIngestingId(null);
    }
  };

  const deleteBook = async (book: Book) => {
    const ok = await confirmDialog({
      title: "Нест кардани китоб",
      description: `Воқеан китоби "${book.title}" нест карда шавад? Ҳамаи қисмҳо ва файлҳои он нест мешаванд.`,
      confirmText: "Нест кардан",
    });
    if (!ok) return;
    try {
      await supabase.storage.from("book-files").remove([`${book.id}/${book.source_filename ?? ""}`].filter(Boolean));
      const { error } = await supabase.from("books").update({ deleted_at: new Date().toISOString() }).eq("id", book.id);
      if (error) throw error;
      toast.success("Китоб нест шуд");
      qc.invalidateQueries({ queryKey: ["librarian-books"] });
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const STATUS_CONFIG: Record<string, { label: string; bg: string; color: string }> = {
    none:       { label: "Коркарднашуда", bg: "hsl(var(--muted))",           color: "hsl(var(--muted-foreground))" },
    pending:    { label: "Дар навбат",    bg: "hsl(38 92% 50% / 0.12)",      color: "hsl(38 84% 38%)" },
    processing: { label: "Коркард...",    bg: "hsl(217 91% 60% / 0.12)",     color: "hsl(217 80% 48%)" },
    completed:  { label: "Тайёр",         bg: "hsl(160 70% 36% / 0.12)",     color: "hsl(160 68% 30%)" },
    failed:     { label: "Хато",          bg: "hsl(0 78% 52% / 0.1)",        color: "hsl(0 72% 44%)" },
  };

  const completedCount = books?.filter((b) => b.ingestion_status === "completed").length ?? 0;
  const totalChunks = books?.reduce((s, b) => s + (b.chunks_count ?? 0), 0) ?? 0;
  const publishedCount = books?.filter((b) => b.is_published).length ?? 0;

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Идораи китобҳо</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            Китобҳо барои AI Chat — коркарди худкор ба қисмҳо (chunks)
          </p>
        </div>
        <Dialog open={openUpload} onOpenChange={setOpenUpload}>
          <DialogTrigger asChild>
            <Button size="sm" className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
              <Upload className="h-3.5 w-3.5" />
              Китоби нав
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
            <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(217 91% 60% / 0.12)" }}>
                  <Upload className="h-5 w-5" style={{ color: "hsl(217 80% 48%)" }} />
                </div>
                <DialogTitle className="text-[15px] font-bold">Илова кардани китоби нав</DialogTitle>
              </div>
            </DialogHeader>
            <div className="p-6 space-y-4">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Номи китоб <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Input className="h-10 rounded-xl text-[13px]" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Усулҳои ададӣ" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Муаллиф</Label>
                <Input className="h-10 rounded-xl text-[13px]" value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Алиев Б." />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Забон</Label>
                <Select value={language} onValueChange={setLanguage}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tg">Тоҷикӣ</SelectItem>
                    <SelectItem value="ru">Русӣ</SelectItem>
                    <SelectItem value="en">Англисӣ</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setMode("file")}
                  className="text-[12.5px] font-semibold px-3.5 py-2 rounded-xl transition-colors"
                  style={mode === "file"
                    ? { background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }
                    : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
                  Файл (PDF/DOCX)
                </button>
                <button type="button" onClick={() => setMode("text")}
                  className="text-[12.5px] font-semibold px-3.5 py-2 rounded-xl transition-colors"
                  style={mode === "text"
                    ? { background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }
                    : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
                  Матн (paste)
                </button>
              </div>
              {mode === "file" ? (
                <div className="space-y-1.5">
                  <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Файл</Label>
                  <Input className="h-10 rounded-xl text-[13px]" type="file" accept=".pdf,.docx" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                  <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>Танҳо PDF ё DOCX, max 50MB</p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Матни китоб</Label>
                  <Textarea className="rounded-xl text-[13px]" value={pasteText} onChange={(e) => setPasteText(e.target.value)} rows={8} placeholder="Матни пурраи китобро ин ҷо часпонед..." />
                </div>
              )}
            </div>
            <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
              <Button variant="ghost" className="rounded-xl text-[13px]" onClick={() => setOpenUpload(false)} disabled={uploading}>Бекор</Button>
              <Button className="flex-1 rounded-xl text-[13px] gap-1.5" onClick={handleUpload} disabled={uploading}>
                {uploading ? <><Loader2 className="h-4 w-4 animate-spin" /> Коркард...</> : "Бор кардан"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: BookOpen, label: "Китобҳо",  value: books?.length ?? 0, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)", sub: "Ҳамагӣ" },
          { icon: Brain,    label: "AI тайёр",  value: completedCount,     color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)", sub: "Коркардшуда" },
          { icon: FileText, label: "Қисмҳо",    value: totalChunks,        color: "hsl(263 76% 52%)", bg: "hsl(263 80% 60% / 0.12)", sub: "Chunks" },
          { icon: Check,    label: "Нашршуда",  value: publishedCount,     color: "hsl(187 68% 32%)", bg: "hsl(187 70% 42% / 0.12)", sub: "Дастрас барои хониш" },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
                <span className="text-[9px]" style={{ color: "hsl(var(--muted-foreground))", opacity: 0.7 }}>· {s.sub}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Books list */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center justify-between gap-3 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-4 w-4" style={{ color: "hsl(var(--primary))" }} />
            <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Рӯйхати китобҳо</h3>
            <span className="text-[11px] tabular-nums px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
              {books?.length ?? 0}
            </span>
          </div>
        </div>

        <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 p-5">
                <Skeleton className="h-10 w-10 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
            ))
          ) : !books?.length ? (
            <div className="p-16 text-center">
              <FileText className="h-10 w-10 mx-auto mb-3" style={{ color: "hsl(var(--muted-foreground))", opacity: 0.4 }} />
              <p className="text-[13px] font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳанӯз китобе бор карда нашудааст</p>
            </div>
          ) : (
            books.map((b) => {
              const sc = STATUS_CONFIG[b.ingestion_status] ?? STATUS_CONFIG.none;
              return (
                <div key={b.id} className="flex items-center gap-4 px-5 py-3.5 transition-colors"
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = ""; }}>
                  <div className="h-10 w-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: sc.bg, color: sc.color }}>
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{b.title}</p>
                    <div className="flex items-center gap-2.5 text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {b.author && <span>{b.author}</span>}
                      <span>{b.language === "tg" ? "Тоҷикӣ" : b.language === "ru" ? "Русӣ" : "Англисӣ"}</span>
                      {b.chunks_count > 0 && <span>{b.chunks_count} қисм</span>}
                    </div>
                  </div>
                  <Badge className="rounded-lg text-[10.5px] font-semibold border-0" style={{ background: sc.bg, color: sc.color }}>
                    {sc.label}
                  </Badge>
                  <Button size="icon" variant="ghost" className="h-8 w-8 rounded-lg" disabled={ingestingId === b.id || !b.source_filename} onClick={() => reingest(b.id)} title="Бозкоркард">
                    {ingestingId === b.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  </Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8 rounded-lg hover:bg-destructive/10 hover:text-destructive" onClick={() => deleteBook(b)} title="Нест кардан">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* How it works card */}
      <div className="flex items-start gap-4 p-5 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="h-10 w-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "hsl(var(--primary)/0.12)" }}>
          <Sparkles className="h-5 w-5" style={{ color: "hsl(var(--primary))" }} />
        </div>
        <div>
          <p className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Чӣ хел кор мекунад?</p>
          <p className="text-[13px] mt-1.5 leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
            Файл бор мекунед → система онро ба қисмҳои хурд (chunks) ҷудо мекунад → AI Chat танҳо аз ҳамин китобҳо ҷавоб медиҳад бо нишон додани манбаъ. Ҳеҷ маълумоти беруна истифода намешавад.
          </p>
        </div>
      </div>
    </div>
  );
}
