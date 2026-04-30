import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Loader2, Upload, Sparkles, FileText, Trash2, RefreshCw, BookOpen } from "lucide-react";
import { useConfirm } from "@/lib/confirmDialog";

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
  const { confirm, dialog } = useConfirm();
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
        storagePath = `${book.id}/${file.name}`;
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
    const ok = await confirm({
      title: "Нест кардани китоб",
      description: `Воқеан китоби "${book.title}" нест карда шавад? Ҳамаи қисмҳо ва файлҳои он нест мешаванд.`,
      confirmText: "Нест кардан",
      variant: "destructive",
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

  const statusBadge = (s: string) => {
    const map: Record<string, { label: string; variant: any }> = {
      none: { label: "Коркарднашуда", variant: "outline" },
      pending: { label: "Дар навбат", variant: "secondary" },
      processing: { label: "Дар коркард", variant: "secondary" },
      completed: { label: "Тайёр", variant: "default" },
      failed: { label: "Хато", variant: "destructive" },
    };
    const v = map[s] ?? map.none;
    return <Badge variant={v.variant}>{v.label}</Badge>;
  };

  return (
    <div className="space-y-6 p-6">
      {dialog}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><BookOpen className="h-6 w-6" /> Китобхонаи AI</h1>
          <p className="text-sm text-muted-foreground mt-1">Идоракунии китобҳо барои AI Chat (NotebookLM-style)</p>
        </div>
        <Dialog open={openUpload} onOpenChange={setOpenUpload}>
          <DialogTrigger asChild>
            <Button><Upload className="h-4 w-4 mr-2" /> Китоби нав</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Илова кардани китоби нав</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Номи китоб *</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Усулҳои ададӣ" />
              </div>
              <div>
                <Label>Муаллиф</Label>
                <Input value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Алиев Б." />
              </div>
              <div>
                <Label>Забон</Label>
                <Select value={language} onValueChange={setLanguage}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tg">Тоҷикӣ</SelectItem>
                    <SelectItem value="ru">Русӣ</SelectItem>
                    <SelectItem value="en">Англисӣ</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-2">
                <Button type="button" variant={mode === "file" ? "default" : "outline"} size="sm" onClick={() => setMode("file")}>Файл (PDF/DOCX)</Button>
                <Button type="button" variant={mode === "text" ? "default" : "outline"} size="sm" onClick={() => setMode("text")}>Матн (paste)</Button>
              </div>
              {mode === "file" ? (
                <div>
                  <Label>Файл</Label>
                  <Input type="file" accept=".pdf,.docx" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                  <p className="text-xs text-muted-foreground mt-1">Танҳо PDF ё DOCX, max 50MB</p>
                </div>
              ) : (
                <div>
                  <Label>Матни китоб</Label>
                  <Textarea value={pasteText} onChange={(e) => setPasteText(e.target.value)} rows={8} placeholder="Матни пурраи китобро ин ҷо часпонед..." />
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpenUpload(false)} disabled={uploading}>Бекор</Button>
              <Button onClick={handleUpload} disabled={uploading}>
                {uploading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Коркард...</> : "Бор кардан"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Китобҳо ({books?.length ?? 0})</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-16 w-full" />)}</div>
          ) : !books?.length ? (
            <div className="text-center py-12 text-muted-foreground">
              <FileText className="h-12 w-12 mx-auto mb-3 opacity-30" />
              Ҳанӯз китобе бор карда нашудааст
            </div>
          ) : (
            <div className="space-y-2">
              {books.map((b) => (
                <div key={b.id} className="flex items-center gap-3 rounded-lg border p-3 hover:bg-muted/50">
                  <FileText className="h-8 w-8 text-muted-foreground shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{b.title}</div>
                    <div className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                      {b.author && <span>{b.author}</span>}
                      <span className="uppercase">{b.language}</span>
                      {b.chunks_count > 0 && <span>• {b.chunks_count} қисм</span>}
                    </div>
                  </div>
                  {statusBadge(b.ingestion_status)}
                  <Button size="icon" variant="ghost" disabled={ingestingId === b.id || !b.source_filename} onClick={() => reingest(b.id)} title="Бозкоркард">
                    {ingestingId === b.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => deleteBook(b)} title="Нест кардан">
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="bg-primary/5 border-primary/20">
        <CardContent className="flex items-start gap-3 pt-6">
          <Sparkles className="h-5 w-5 text-primary shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-medium">Чӣ хел кор мекунад?</p>
            <p className="text-muted-foreground mt-1">
              Файл бор мекунед → система онро ба қисмҳои хурд (chunks) ҷудо мекунад → AI Chat танҳо аз ҳамин китобҳо ҷавоб медиҳад бо нишон додани манбаъ. Ҳеҷ маълумоти беруна истифода намешавад.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
