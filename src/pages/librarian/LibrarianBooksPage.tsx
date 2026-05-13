import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Loader2, Upload, Sparkles, FileText, Trash2, RefreshCw, BookOpen, ArrowUpRight, Brain, Check } from "lucide-react";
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

  const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
    none:       { label: "Коркарднашуда", color: "neutral" },
    pending:    { label: "Дар навбат",    color: "warn" },
    processing: { label: "Коркард...",    color: "info" },
    completed:  { label: "Тайёр",        color: "success" },
    failed:     { label: "Хато",         color: "rose" },
  };

  const completedCount = books?.filter((b) => b.ingestion_status === "completed").length ?? 0;
  const totalChunks = books?.reduce((s, b) => s + (b.chunks_count ?? 0), 0) ?? 0;

  return (
    <div className="space-y-10 pb-20 animate-in fade-in duration-700">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-1 w-10 bg-primary rounded-full" />
            <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">Китобхонаи AI</span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">
            Идораи китобҳо
          </h1>
          <p className="text-slate-400 font-bold text-lg">Китобҳо барои AI Chat — NotebookLM тарз</p>
        </div>
        <Dialog open={openUpload} onOpenChange={setOpenUpload}>
          <DialogTrigger asChild>
            <Button className="h-12 px-8 rounded-2xl premium-shadow font-black gap-2">
              <Upload className="h-5 w-5" />
              КИТОБИ НАВ
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg rounded-2xl">
            <DialogHeader>
              <DialogTitle className="font-black">Илова кардани китоби нав</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label className="font-bold">Номи китоб *</Label>
                <Input className="rounded-xl" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Усулҳои ададӣ" />
              </div>
              <div className="space-y-1.5">
                <Label className="font-bold">Муаллиф</Label>
                <Input className="rounded-xl" value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Алиев Б." />
              </div>
              <div className="space-y-1.5">
                <Label className="font-bold">Забон</Label>
                <Select value={language} onValueChange={setLanguage}>
                  <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tg">Тоҷикӣ</SelectItem>
                    <SelectItem value="ru">Русӣ</SelectItem>
                    <SelectItem value="en">Англисӣ</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-2">
                <Button type="button" variant={mode === "file" ? "default" : "outline"} className="rounded-xl font-bold" size="sm" onClick={() => setMode("file")}>Файл (PDF/DOCX)</Button>
                <Button type="button" variant={mode === "text" ? "default" : "outline"} className="rounded-xl font-bold" size="sm" onClick={() => setMode("text")}>Матн (paste)</Button>
              </div>
              {mode === "file" ? (
                <div className="space-y-1.5">
                  <Label className="font-bold">Файл</Label>
                  <Input className="rounded-xl" type="file" accept=".pdf,.docx" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                  <p className="text-xs text-slate-400 font-bold">Танҳо PDF ё DOCX, max 50MB</p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label className="font-bold">Матни китоб</Label>
                  <Textarea className="rounded-xl" value={pasteText} onChange={(e) => setPasteText(e.target.value)} rows={8} placeholder="Матни пурраи китобро ин ҷо часпонед..." />
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" className="rounded-xl font-bold" onClick={() => setOpenUpload(false)} disabled={uploading}>Бекор</Button>
              <Button className="rounded-xl font-bold" onClick={handleUpload} disabled={uploading}>
                {uploading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Коркард...</> : "Бор кардан"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { label: "КИТОБҲО", value: books?.length ?? 0, icon: BookOpen, color: "blue", sub: "Ҳамагӣ" },
          { label: "AI ТАЙЁР", value: completedCount, icon: Brain, color: "emerald", sub: "Коркарднашуда" },
          { label: "ҚИСМҲО", value: totalChunks, icon: FileText, color: "violet", sub: "Chunks" },
          { label: "ДАРСГОҲ", value: books?.filter((b) => b.is_published).length ?? 0, icon: Check, color: "rose", sub: "Нашрнашуда" },
        ].map((s, i) => (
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

      {/* Books list */}
      <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
        <div className="p-6 border-b bg-white/50 backdrop-blur-sm flex items-center justify-between">
          <h3 className="text-xl font-black tracking-tight flex items-center gap-3">
            <BookOpen className="h-5 w-5 text-primary" />
            Рӯйхати китобҳо
            <Badge className="bg-primary text-white rounded-lg font-black">{books?.length ?? 0}</Badge>
          </h3>
        </div>

        <div className="divide-y divide-slate-100">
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
              <FileText className="h-12 w-12 text-slate-200 mx-auto mb-4" />
              <p className="font-bold text-slate-400">Ҳанӯз китобе бор карда нашудааст</p>
            </div>
          ) : (
            books.map((b) => {
              const sc = STATUS_CONFIG[b.ingestion_status] ?? STATUS_CONFIG.none;
              return (
                <div key={b.id} className="flex items-center gap-4 px-6 py-4 hover:bg-slate-50/50 transition-colors group">
                  <div className={cn(
                    "w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-110 duration-300",
                    b.ingestion_status === "completed" ? "bg-emerald-50 text-emerald-600" :
                    b.ingestion_status === "failed" ? "bg-rose-50 text-rose-600" :
                    b.ingestion_status === "processing" ? "bg-blue-50 text-blue-600" :
                    "bg-slate-100 text-slate-500"
                  )}>
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-slate-900 truncate text-sm">{b.title}</p>
                    <div className="flex items-center gap-3 text-[11px] font-bold text-slate-400 uppercase mt-0.5">
                      {b.author && <span>{b.author}</span>}
                      <span>{b.language === "tg" ? "Тоҷ" : b.language === "ru" ? "Рус" : "Инг"}</span>
                      {b.chunks_count > 0 && <span>{b.chunks_count} қисм</span>}
                    </div>
                  </div>
                  <Badge className={cn(
                    "font-bold rounded-lg text-[10px]",
                    b.ingestion_status === "completed" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" :
                    b.ingestion_status === "failed" ? "bg-rose-50 text-rose-700 border border-rose-200" :
                    b.ingestion_status === "processing" ? "bg-blue-50 text-blue-700 border border-blue-200" :
                    "bg-slate-100 text-slate-600"
                  )}>
                    {sc.label}
                  </Badge>
                  <Button size="icon" variant="ghost" className="rounded-xl" disabled={ingestingId === b.id || !b.source_filename} onClick={() => reingest(b.id)} title="Бозкоркард">
                    {ingestingId === b.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  </Button>
                  <Button size="icon" variant="ghost" className="rounded-xl hover:bg-destructive/5 hover:text-destructive" onClick={() => deleteBook(b)} title="Нест кардан">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              );
            })
          )}
        </div>
      </PremiumCard>

      {/* How it works card */}
      <PremiumCard className="p-8 border-none shadow-xl bg-gradient-to-br from-primary/5 to-white">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <p className="font-black text-slate-900 text-lg">Чӣ хел кор мекунад?</p>
            <p className="text-slate-500 font-bold text-sm mt-2 leading-relaxed">
              Файл бор мекунед → система онро ба қисмҳои хурд (chunks) ҷудо мекунад → AI Chat танҳо аз ҳамин китобҳо ҷавоб медиҳад бо нишон додани манбаъ. Ҳеҷ маълумоти беруна истифода намешавад.
            </p>
          </div>
        </div>
      </PremiumCard>
    </div>
  );
}
