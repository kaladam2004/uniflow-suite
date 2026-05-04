import { useState, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Search, Download, CheckCircle, XCircle, BookOpen, Upload, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { TableResponsive } from "@/components/ui/TableResponsive";

const SUB_STATUS: Record<string, { label: string; cls: string }> = {
  submitted:    { label: "Фиристода",  cls: "bg-amber-50 text-amber-700 border border-amber-200" },
  under_review: { label: "Дар кӯрас",  cls: "bg-blue-50 text-blue-700 border border-blue-200" },
  approved:     { label: "Тасдиқ",     cls: "bg-green-50 text-green-700 border border-green-200" },
  rejected:     { label: "Рад",        cls: "bg-red-50 text-red-700 border border-red-200" },
};

export default function LibraryPage() {
  const { user, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const isLibrarian = hasAnyRole(["super_admin", "librarian"]);
  const isTeacher   = hasAnyRole(["teacher"]);

  const [search,      setSearch]      = useState("");
  const [catFilter,   setCatFilter]   = useState("all");
  const [bookDialog,  setBookDialog]  = useState(false);
  const [subDialog,   setSubDialog]   = useState(false);
  const [reviewDialog,setReviewDialog]= useState<any>(null);
  const [reviewNote,  setReviewNote]  = useState("");
  const [bookForm,    setBookForm]    = useState({ title: "", author: "", isbn: "", description: "", language: "tg", publish_year: "", category_id: "", is_public: true });
  const [subForm,     setSubForm]     = useState({ title: "", description: "" });
  const [bookFile,    setBookFile]    = useState<File | null>(null);
  const [subFile,     setSubFile]     = useState<File | null>(null);
  const [bookUploading, setBookUploading] = useState(false);
  const [subUploading,  setSubUploading]  = useState(false);
  const bookFileRef = useRef<HTMLInputElement>(null);
  const subFileRef  = useRef<HTMLInputElement>(null);

  const { data: categories = [] } = useQuery({ queryKey: ["book-categories"], queryFn: async () => { const { data } = await supabase.from("book_categories").select("*").is("deleted_at", null); return data ?? []; } });
  const { data: books = [], isLoading } = useQuery({
    queryKey: ["books", catFilter, search],
    queryFn: async () => {
      let q = supabase.from("books").select("*, category:book_categories(name_tg)").is("deleted_at", null).order("title");
      if (catFilter !== "all") q = q.eq("category_id", catFilter);
      const { data } = await q;
      return (data ?? []).filter((b: any) => !search || b.title.toLowerCase().includes(search.toLowerCase()) || b.author?.toLowerCase().includes(search.toLowerCase()));
    },
  });
  const { data: submissions = [] } = useQuery({
    queryKey: ["book-submissions"],
    queryFn: async () => {
      let q = supabase.from("teacher_book_submissions").select(`*, teacher:profiles!teacher_book_submissions_teacher_id_fkey(first_name,last_name)`).order("created_at", { ascending: false });
      if (!isLibrarian) q = q.eq("teacher_id", user!.id);
      const { data } = await q; return data ?? [];
    },
    enabled: isLibrarian || isTeacher,
  });
  const { data: downloadStats = [] } = useQuery({
    queryKey: ["download-stats"],
    queryFn: async () => {
      const { data } = await supabase.from("book_download_logs").select("book_id, books(title)");
      const counts: Record<string, { title: string; count: number }> = {};
      (data ?? []).forEach((d: any) => { if (!counts[d.book_id]) counts[d.book_id] = { title: d.books?.title ?? "—", count: 0 }; counts[d.book_id].count++; });
      return Object.entries(counts).sort((a, b) => b[1].count - a[1].count).slice(0, 10);
    },
    enabled: isLibrarian,
  });

  const uploadPdf = async (file: File, folder: string): Promise<string> => {
    const path = `${folder}/${Date.now()}_${file.name}`;
    const { error } = await supabase.storage.from("book-files").upload(path, file, { upsert: true });
    if (error) throw error;
    const { data } = supabase.storage.from("book-files").getPublicUrl(path);
    return data.publicUrl;
  };

  const handleAddBook = async () => {
    if (!bookForm.title.trim()) return toast.error("Номи китоб лозим аст");
    if (!bookFile) return toast.error("PDF файл интихоб кунед");
    setBookUploading(true);
    try {
      const fileUrl = await uploadPdf(bookFile, "books");
      const { error } = await supabase.from("books").insert({
        title: bookForm.title, author: bookForm.author || null, isbn: bookForm.isbn || null,
        description: bookForm.description || null, language: bookForm.language,
        publish_year: bookForm.publish_year ? +bookForm.publish_year : null,
        category_id: bookForm.category_id || null, is_published: bookForm.is_public,
        file_url: fileUrl, source_filename: bookFile.name,
      } as any);
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["books"] });
      setBookDialog(false);
      toast.success("Китоб илова шуд");
      setBookForm({ title: "", author: "", isbn: "", description: "", language: "tg", publish_year: "", category_id: "", is_public: true });
      setBookFile(null);
      if (bookFileRef.current) bookFileRef.current.value = "";
    } catch (e: any) { toast.error(e.message ?? "Хато"); }
    finally { setBookUploading(false); }
  };

  const handleSubmitBook = async () => {
    if (!subForm.title.trim()) return toast.error("Номи китоб лозим аст");
    if (!subFile) return toast.error("PDF файл интихоб кунед");
    setSubUploading(true);
    try {
      const fileUrl = await uploadPdf(subFile, `submissions/${user!.id}`);
      const { error } = await supabase.from("teacher_book_submissions").insert({
        title: subForm.title, description: subForm.description || null,
        file_url: fileUrl, teacher_id: user!.id,
      });
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["book-submissions"] });
      setSubDialog(false);
      toast.success("Ирсол шуд");
      setSubForm({ title: "", description: "" });
      setSubFile(null);
      if (subFileRef.current) subFileRef.current.value = "";
    } catch (e: any) { toast.error(e.message ?? "Хато"); }
    finally { setSubUploading(false); }
  };

  const reviewSubmission = useMutation({ mutationFn: async ({ id, status, note }: { id: string; status: string; note: string }) => { const { error } = await supabase.from("teacher_book_submissions").update({ status: status as any, review_notes: note || null, reviewed_by: user!.id, reviewed_at: new Date().toISOString() }).eq("id", id); if (error) throw error; }, onSuccess: () => { qc.invalidateQueries({ queryKey: ["book-submissions"] }); setReviewDialog(null); setReviewNote(""); toast.success("Қарор сабт шуд"); }, onError: () => toast.error("Хато") });
  const downloadBook = async (book: any) => { if (!book.file_url) return toast.info("Файл мавҷуд нест"); await supabase.from("book_download_logs").insert({ book_id: book.id, user_id: user!.id }); window.open(book.file_url, "_blank"); };

  const uniqueCategories = new Set(books.map((b: any) => b.category?.name_tg).filter(Boolean)).size;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="smart-page-h1">Китобхона</h1>
        <div className="flex gap-2">
          {isTeacher && (
            <Button variant="outline" size="sm" className="border-border text-foreground" onClick={() => setSubDialog(true)}>
              <Plus className="h-4 w-4 mr-2" /> Китоб юборидан
            </Button>
          )}
          {isLibrarian && (
            <Button size="sm" className="bg-[#1e3a8a] hover:bg-[#1e40af] text-white" onClick={() => setBookDialog(true)}>
              <Plus className="h-4 w-4 mr-2" /> Бургузариш китоб
            </Button>
          )}
        </div>
      </div>

      <Tabs defaultValue="catalog">
        <TabsList className="bg-gray-100 p-1 rounded-xl h-auto">
          <TabsTrigger value="catalog" className="rounded-lg px-5 py-2 text-sm data-[state=active]:bg-white data-[state=active]:shadow-sm">Каталог</TabsTrigger>
          {(isLibrarian || isTeacher) && <TabsTrigger value="submissions" className="rounded-lg px-5 py-2 text-sm data-[state=active]:bg-white data-[state=active]:shadow-sm">Фиристодаҳо</TabsTrigger>}
          {isLibrarian && <TabsTrigger value="stats" className="rounded-lg px-5 py-2 text-sm data-[state=active]:bg-white data-[state=active]:shadow-sm">Омор</TabsTrigger>}
        </TabsList>

        {/* Catalog */}
        <TabsContent value="catalog" className="mt-4 space-y-4">
          {/* Search + filters */}
          <PremiumCard className="p-4">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Ҷустуҷӯи китоб..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-10 bg-background" />
              </div>
              <div className="min-w-[160px]">
                <Select value={catFilter} onValueChange={setCatFilter}>
                  <SelectTrigger className="h-10 bg-background"><SelectValue placeholder="Категория" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Ҳама категорияҳо</SelectItem>
                    {(categories as any[]).map((c: any) => <SelectItem key={c.id} value={c.id}>{c.name_tg}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </PremiumCard>

          {/* Books table */}
          <PremiumCard className="p-0 overflow-hidden">
            {isLoading ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="flex items-center gap-4 py-2">
                    <div className="w-6 h-4 bg-muted rounded animate-pulse" />
                    <div className="flex-1 h-4 bg-muted rounded animate-pulse" />
                    <div className="w-32 h-4 bg-muted rounded animate-pulse" />
                    <div className="w-24 h-4 bg-muted rounded animate-pulse" />
                    <div className="w-16 h-4 bg-muted rounded animate-pulse" />
                    <div className="w-12 h-4 bg-muted rounded animate-pulse ml-auto" />
                  </div>
                ))}
              </div>
            ) : books.length === 0 ? (
              <div className="py-16 flex flex-col items-center gap-3 text-center">
                <BookOpen className="h-12 w-12 text-muted-foreground opacity-20" />
                <p className="text-sm font-medium text-muted-foreground">Китоб ёфт нашуд</p>
                <p className="text-xs text-muted-foreground/60">Ҷустуҷӯро тағйир диҳед ё категорияи дигар интихоб кунед</p>
              </div>
            ) : (
              <TableResponsive
                data={(books as any[]).map((b: any, i: number) => ({
                  id: b.id,
                  number: i + 1,
                  title: b.title,
                  author: b.author ?? "—",
                  category: (b.category as any)?.name_tg ?? "—",
                  language: b.language?.toUpperCase(),
                  download: b.file_url ? "PDF" : "Йўқ",
                  downloadUrl: b.file_url,
                  onDownload: () => downloadBook(b)
                }))}
                columns={[
                  { key: "number", label: "№", className: "text-muted-foreground font-mono text-xs w-12" },
                  { key: "title", label: "Ном", className: "font-bold text-foreground" },
                  { key: "author", label: "Муаллиф", className: "text-muted-foreground font-medium" },
                  { key: "category", label: "Категория", className: "text-muted-foreground font-medium" },
                  { key: "language", label: "Забон", render: (value) => (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold tracking-widest bg-muted text-foreground">{value}</span>
                  )},
                  { key: "download", label: "Зеркашӣ", className: "text-right", render: (_, row) => (
                    <button onClick={row.onDownload} disabled={!row.downloadUrl} className="flex items-center gap-1 text-primary hover:underline text-xs font-bold disabled:text-muted-foreground/40 ml-auto">
                      <Download className="h-3.5 w-3.5" /> {row.download}
                    </button>
                  )}
                ]}
              />
            )}
          </PremiumCard>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Китобхона умумй", value: books.length },
              { label: "Категорияҳо",     value: uniqueCategories },
              { label: "Зеркашӣ",         value: (books as any[]).reduce((a: number, b: any) => a + (b.downloads_count ?? 0), 0) },
              { label: "Баргардондашуда", value: 0 },
            ].map((s, i) => (
              <PremiumCard key={i} className="p-4 text-center">
                <p className="text-2xl font-black text-foreground">{s.value}</p>
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">{s.label}</p>
              </PremiumCard>
            ))}
          </div>
        </TabsContent>

        {/* Submissions */}
        {(isLibrarian || isTeacher) && (
          <TabsContent value="submissions" className="mt-4">
            <PremiumCard className="p-0 overflow-hidden">
              <TableResponsive
                data={(submissions as any[]).map((s: any) => {
                  const st = SUB_STATUS[s.status] ?? { label: s.status, cls: "bg-muted text-muted-foreground" };
                  return {
                    id: s.id,
                    title: s.title,
                    teacher: isLibrarian ? `${s.teacher?.last_name} ${s.teacher?.first_name}` : undefined,
                    status: st.label,
                    statusClass: st.cls,
                    date: new Date(s.created_at).toLocaleDateString("tg-TJ"),
                    canReview: isLibrarian && (s.status === "submitted" || s.status === "under_review"),
                    onReview: () => setReviewDialog(s)
                  };
                })}
                columns={[
                  { key: "title", label: "Унвон", className: "font-bold text-foreground" },
                  ...(isLibrarian ? [{ key: "teacher", label: "Омӯзгор", className: "text-muted-foreground" }] : []),
                  { key: "status", label: "Ҳолат", render: (value, row) => (
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold tracking-widest ${row.statusClass}`}>{value}</span>
                  )},
                  { key: "date", label: "Сана", className: "text-muted-foreground text-xs font-mono" },
                  ...(isLibrarian ? [{ key: "action", label: "Амал", className: "text-right", render: (_, row) => (
                    row.canReview ? (
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={row.onReview}>Кӯрас</Button>
                    ) : null
                  )}] : [])
                ]}
                emptyMessage="Фиристода нест"
              />
            </PremiumCard>
          </TabsContent>
        )}

        {/* Stats tab */}
        {isLibrarian && (
          <TabsContent value="stats" className="mt-4">
            <PremiumCard className="p-5">
              <h3 className="font-bold text-foreground mb-4">10 китоби бештар зеркашидашуда</h3>
              <div className="space-y-2">
                {downloadStats.length === 0 ? <p className="text-sm text-muted-foreground">Омор нест</p> :
                  downloadStats.map(([id, { title, count }], i) => (
                    <div key={id} className="flex items-center gap-3 py-2 border-b border-border last:border-0">
                      <span className="text-muted-foreground text-sm font-mono w-5">{i + 1}.</span>
                      <span className="flex-1 text-sm font-medium text-foreground">{title}</span>
                      <span className="text-xs font-black text-primary bg-primary/10 px-2 py-1 rounded-lg">{count} бор</span>
                    </div>
                  ))}
              </div>
            </PremiumCard>
          </TabsContent>
        )}
      </Tabs>

      {/* Add Book Dialog */}
      <Dialog open={bookDialog} onOpenChange={v => { setBookDialog(v); if (!v) { setBookFile(null); if (bookFileRef.current) bookFileRef.current.value = ""; } }}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader><DialogTitle>Китоб илова кардан</DialogTitle></DialogHeader>
          <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-1">
            <div><Label className="text-xs">Унвон *</Label><Input className="h-9 mt-1" value={bookForm.title} onChange={e => setBookForm(p => ({ ...p, title: e.target.value }))} /></div>
            <div><Label className="text-xs">Муаллиф</Label><Input className="h-9 mt-1" value={bookForm.author} onChange={e => setBookForm(p => ({ ...p, author: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label className="text-xs">Соли нашр</Label><Input className="h-9 mt-1" type="number" value={bookForm.publish_year} onChange={e => setBookForm(p => ({ ...p, publish_year: e.target.value }))} /></div>
              <div><Label className="text-xs">Забон</Label>
                <Select value={bookForm.language} onValueChange={v => setBookForm(p => ({ ...p, language: v }))}>
                  <SelectTrigger className="h-9 mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="tg">Тоҷикӣ</SelectItem><SelectItem value="ru">Русӣ</SelectItem><SelectItem value="en">Англисӣ</SelectItem></SelectContent>
                </Select>
              </div>
            </div>
            <div><Label className="text-xs">Тавсиф</Label><Textarea className="mt-1" value={bookForm.description} onChange={e => setBookForm(p => ({ ...p, description: e.target.value }))} rows={2} /></div>
            <div>
              <Label className="text-xs">PDF Файл *</Label>
              <div
                className="mt-1 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/30 px-4 py-5 cursor-pointer hover:bg-muted/50 transition"
                onClick={() => bookFileRef.current?.click()}
              >
                {bookFile ? (
                  <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <FileText className="h-5 w-5 text-primary" />
                    <span className="truncate max-w-[280px]">{bookFile.name}</span>
                    <span className="text-xs text-muted-foreground">({(bookFile.size / 1024 / 1024).toFixed(1)} MB)</span>
                  </div>
                ) : (
                  <>
                    <Upload className="h-8 w-8 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">PDF файлро ин ҷо партоед ё клик кунед</p>
                    <p className="text-xs text-muted-foreground/60">Танҳо PDF, max 50MB</p>
                  </>
                )}
              </div>
              <input ref={bookFileRef} type="file" accept=".pdf" className="hidden" onChange={e => setBookFile(e.target.files?.[0] ?? null)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBookDialog(false)} disabled={bookUploading}>Бекор</Button>
            <Button className="bg-[#1e3a8a] text-white" onClick={handleAddBook} disabled={bookUploading}>
              {bookUploading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Юкланяпти...</> : "Захира"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Submit Book Dialog */}
      <Dialog open={subDialog} onOpenChange={v => { setSubDialog(v); if (!v) { setSubFile(null); if (subFileRef.current) subFileRef.current.value = ""; } }}>
        <DialogContent className="rounded-2xl">
          <DialogHeader><DialogTitle>Китоб юбориш ба китобхона</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">Унвон *</Label><Input className="h-9 mt-1" value={subForm.title} onChange={e => setSubForm(p => ({ ...p, title: e.target.value }))} /></div>
            <div><Label className="text-xs">Тавсиф</Label><Textarea className="mt-1" value={subForm.description} onChange={e => setSubForm(p => ({ ...p, description: e.target.value }))} rows={2} /></div>
            <div>
              <Label className="text-xs">PDF Файл *</Label>
              <div
                className="mt-1 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/30 px-4 py-5 cursor-pointer hover:bg-muted/50 transition"
                onClick={() => subFileRef.current?.click()}
              >
                {subFile ? (
                  <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <FileText className="h-5 w-5 text-primary" />
                    <span className="truncate max-w-[260px]">{subFile.name}</span>
                    <span className="text-xs text-muted-foreground">({(subFile.size / 1024 / 1024).toFixed(1)} MB)</span>
                  </div>
                ) : (
                  <>
                    <Upload className="h-8 w-8 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">PDF файлро ин ҷо партоед ё клик кунед</p>
                    <p className="text-xs text-muted-foreground/60">Танҳо PDF, max 50MB</p>
                  </>
                )}
              </div>
              <input ref={subFileRef} type="file" accept=".pdf" className="hidden" onChange={e => setSubFile(e.target.files?.[0] ?? null)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSubDialog(false)} disabled={subUploading}>Бекор</Button>
            <Button className="bg-[#1e3a8a] text-white" onClick={handleSubmitBook} disabled={subUploading}>
              {subUploading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Юкланяпти...</> : "Фиристодан"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Review Dialog */}
      <Dialog open={!!reviewDialog} onOpenChange={() => setReviewDialog(null)}>
        <DialogContent className="rounded-2xl">
          <DialogHeader><DialogTitle>Фиристодаро кӯрас кардан</DialogTitle></DialogHeader>
          {reviewDialog && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-gray-50 text-sm font-medium text-gray-800">{reviewDialog.title}</div>
              {reviewDialog.file_url && (
                <a href={reviewDialog.file_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm font-medium text-[#1e3a8a] hover:bg-muted transition">
                  <FileText className="h-4 w-4" /> PDF файлни кўриш
                </a>
              )}
              <div><Label className="text-xs">Изоҳ</Label><Textarea className="mt-1" value={reviewNote} onChange={e => setReviewNote(e.target.value)} rows={2} /></div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewDialog(null)}>Бекор</Button>
            <Button variant="destructive" onClick={() => reviewSubmission.mutate({ id: reviewDialog.id, status: "rejected", note: reviewNote })}><XCircle className="h-3.5 w-3.5 mr-1" />Рад</Button>
            <Button className="bg-green-600 hover:bg-green-700 text-white" onClick={() => reviewSubmission.mutate({ id: reviewDialog.id, status: "approved", note: reviewNote })}><CheckCircle className="h-3.5 w-3.5 mr-1" />Тасдиқ</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
