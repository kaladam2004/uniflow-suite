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
import {
  Plus, Search, Download, CheckCircle, XCircle, BookOpen,
  Upload, FileText, Loader2, Tag, Trash2, Eye, EyeOff,
} from "lucide-react";
import { toast } from "sonner";
import { SmartCard, SmartStatCard, SmartBadge } from "@/components/smart";
import { confirmDialog } from "@/lib/confirmDialog";

const SUB_STATUS: Record<string, { label: string; variant: "warn" | "info" | "success" | "danger" | "neutral" }> = {
  submitted:    { label: "Фиристода",  variant: "warn" },
  under_review: { label: "Дар кӯрас",  variant: "info" },
  approved:     { label: "Тасдиқ",     variant: "success" },
  rejected:     { label: "Рад",        variant: "danger" },
};

const LANG_LABEL: Record<string, string> = { tg: "Тоҷикӣ", ru: "Русӣ", en: "Англисӣ" };

export default function LibraryPage() {
  const { user, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const isLibrarian = hasAnyRole(["super_admin", "librarian"]);
  const isTeacher   = hasAnyRole(["teacher"]);

  /* ── search / filter ── */
  const [search,    setSearch]    = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [langFilter, setLangFilter] = useState("all");

  /* ── dialogs ── */
  const [bookDialog,    setBookDialog]    = useState(false);
  const [subDialog,     setSubDialog]     = useState(false);
  const [catDialog,     setCatDialog]     = useState(false);
  const [reviewDialog,  setReviewDialog]  = useState<any>(null);
  const [reviewNote,    setReviewNote]    = useState("");
  const [editBook,      setEditBook]      = useState<any>(null);

  /* ── book form ── */
  const emptyBook = { title: "", author: "", isbn: "", description: "", language: "tg", publish_year: "", category_id: "", is_published: true };
  const [bookForm, setBookForm] = useState({ ...emptyBook });
  const [bookFile, setBookFile] = useState<File | null>(null);
  const [bookUploading, setBookUploading] = useState(false);
  const bookFileRef = useRef<HTMLInputElement>(null);

  /* ── submission form ── */
  const [subForm, setSubForm] = useState({ title: "", description: "" });
  const [subFile, setSubFile] = useState<File | null>(null);
  const [subUploading, setSubUploading] = useState(false);
  const subFileRef = useRef<HTMLInputElement>(null);

  /* ── category form ── */
  const [catName, setCatName] = useState("");

  /* ════════════════════════════════════════════
     QUERIES
  ════════════════════════════════════════════ */
  const { data: categories = [] } = useQuery({
    queryKey: ["book-categories"],
    queryFn: async () => {
      const { data } = await supabase.from("book_categories").select("*").is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });

  const { data: books = [], isLoading } = useQuery({
    queryKey: ["books", catFilter, search, langFilter],
    queryFn: async () => {
      let q = supabase.from("books").select("*, category:book_categories(id,name_tg)").is("deleted_at", null).order("title");
      if (catFilter !== "all") q = q.eq("category_id", catFilter);
      if (langFilter !== "all") q = q.eq("language", langFilter);
      const { data } = await q;
      return (data ?? []).filter((b: any) =>
        !search ||
        b.title.toLowerCase().includes(search.toLowerCase()) ||
        (b.author ?? "").toLowerCase().includes(search.toLowerCase())
      );
    },
  });

  const { data: submissions = [] } = useQuery({
    queryKey: ["book-submissions"],
    queryFn: async () => {
      let q = supabase
        .from("teacher_book_submissions")
        .select("*, teacher:profiles!teacher_book_submissions_teacher_id_fkey(first_name,last_name)")
        .order("created_at", { ascending: false });
      if (!isLibrarian) q = q.eq("teacher_id", user!.id);
      const { data } = await q;
      return data ?? [];
    },
    enabled: isLibrarian || isTeacher,
  });

  /* ════════════════════════════════════════════
     HELPERS
  ════════════════════════════════════════════ */
  const uploadPdf = async (file: File, folder: string): Promise<string> => {
    const path = `${folder}/${Date.now()}_${file.name}`;
    const { error } = await supabase.storage.from("book-files").upload(path, file, { upsert: true });
    if (error) throw error;
    return supabase.storage.from("book-files").getPublicUrl(path).data.publicUrl;
  };

  const resetBookDialog = () => {
    setBookForm({ ...emptyBook });
    setBookFile(null);
    setEditBook(null);
    if (bookFileRef.current) bookFileRef.current.value = "";
  };

  /* ════════════════════════════════════════════
     MUTATIONS
  ════════════════════════════════════════════ */
  const handleSaveBook = async () => {
    if (!bookForm.title.trim()) return toast.error("Номи китоб лозим аст");
    if (!editBook && !bookFile) return toast.error("PDF файл интихоб кунед");

    setBookUploading(true);
    try {
      let fileUrl: string | undefined = editBook?.file_url;
      let sourceFilename: string | undefined = editBook?.source_filename;

      if (bookFile) {
        fileUrl = await uploadPdf(bookFile, "books");
        sourceFilename = bookFile.name;
      }

      const payload: any = {
        title: bookForm.title.trim(),
        author: bookForm.author.trim() || null,
        isbn: bookForm.isbn.trim() || null,
        description: bookForm.description.trim() || null,
        language: bookForm.language,
        publish_year: bookForm.publish_year ? +bookForm.publish_year : null,
        category_id: bookForm.category_id || null,
        is_published: bookForm.is_published,
        file_url: fileUrl ?? null,
        source_filename: sourceFilename ?? null,
      };

      if (editBook) {
        const { error } = await supabase.from("books").update(payload).eq("id", editBook.id);
        if (error) throw error;
        toast.success("Китоб навсозӣ шуд");
      } else {
        const { error } = await supabase.from("books").insert(payload);
        if (error) throw error;
        toast.success("Китоб илова шуд");
      }

      qc.invalidateQueries({ queryKey: ["books"] });
      setBookDialog(false);
      resetBookDialog();
    } catch (e: any) {
      toast.error(e.message ?? "Хато");
    } finally {
      setBookUploading(false);
    }
  };

  const handleDeleteBook = async (book: any) => {
    const ok = await confirmDialog({
      title: "Нест кардани китоб",
      description: `Китоби "${book.title}" нест карда шавад?`,
      confirmText: "Нест кардан",
    });
    if (!ok) return;
    await supabase.from("books").update({ deleted_at: new Date().toISOString() }).eq("id", book.id);
    qc.invalidateQueries({ queryKey: ["books"] });
    toast.success("Китоб нест шуд");
  };

  const handleTogglePublish = async (book: any) => {
    await supabase.from("books").update({ is_published: !book.is_published }).eq("id", book.id);
    qc.invalidateQueries({ queryKey: ["books"] });
    toast.success(book.is_published ? "Пинҳон шуд" : "Нашр шуд");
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
      setSubForm({ title: "", description: "" });
      setSubFile(null);
      if (subFileRef.current) subFileRef.current.value = "";
      toast.success("Ирсол шуд");
    } catch (e: any) {
      toast.error(e.message ?? "Хато");
    } finally {
      setSubUploading(false);
    }
  };

  const reviewSubmission = useMutation({
    mutationFn: async ({ id, status, note }: { id: string; status: string; note: string }) => {
      const { error } = await supabase.from("teacher_book_submissions").update({
        status: status as any, review_notes: note || null,
        reviewed_by: user!.id, reviewed_at: new Date().toISOString(),
      }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["book-submissions"] });
      setReviewDialog(null); setReviewNote("");
      toast.success("Қарор сабт шуд");
    },
    onError: () => toast.error("Хато"),
  });

  const addCategory = useMutation({
    mutationFn: async (name: string) => {
      const { error } = await supabase.from("book_categories").insert({ name_tg: name.trim() });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["book-categories"] });
      setCatName("");
      toast.success("Категория илова шуд");
    },
    onError: () => toast.error("Хато"),
  });

  const deleteCategory = async (cat: any) => {
    const ok = await confirmDialog({
      title: "Нест кардани категория",
      description: `"${cat.name_tg}" нест карда шавад?`,
      confirmText: "Нест",
    });
    if (!ok) return;
    await (supabase.from("book_categories").update({ deleted_at: new Date().toISOString() } as any).eq("id", cat.id));
    qc.invalidateQueries({ queryKey: ["book-categories"] });
    toast.success("Категория нест шуд");
  };

  const downloadBook = async (book: any) => {
    if (!book.file_url) return toast.info("Файл мавҷуд нест");
    await supabase.from("book_download_logs").insert({ book_id: book.id, user_id: user!.id });
    window.open(book.file_url, "_blank");
  };

  /* ════════════════════════════════════════════
     RENDER
  ════════════════════════════════════════════ */
  const totalPdf = (books as any[]).filter((b: any) => !!b.file_url).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="smart-page-h1">Китобхонаи рақамӣ</h1>
          <p className="smart-page-subtitle">Каталоги PDF-китобҳо барои омӯзиш</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {isLibrarian && (
            <>
              <Button variant="outline" size="sm" onClick={() => setCatDialog(true)}>
                <Tag className="h-4 w-4 mr-1.5" /> Категорияҳо
              </Button>
              <Button size="sm" className="bg-[hsl(var(--sm-navy))] text-white hover:bg-[hsl(var(--sm-navy))]/90" onClick={() => { resetBookDialog(); setBookDialog(true); }}>
                <Plus className="h-4 w-4 mr-1.5" /> Китоби нав
              </Button>
            </>
          )}
          {isTeacher && (
            <Button variant="outline" size="sm" onClick={() => setSubDialog(true)}>
              <Upload className="h-4 w-4 mr-1.5" /> Китоб юборидан
            </Button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <SmartStatCard label="Ҳамаи китобҳо" value={books.length}  loading={isLoading} icon={BookOpen} tone="blue"   />
        <SmartStatCard label="PDF мавҷуд"     value={totalPdf}     loading={isLoading} icon={FileText} tone="green"  />
        <SmartStatCard label="Категорияҳо"    value={categories.length}               icon={Tag}      tone="violet" />
        <SmartStatCard label="Фиристодаҳо"   value={(submissions as any[]).filter((s: any) => ["submitted","under_review"].includes(s.status)).length} icon={Upload} tone="amber" />
      </div>

      <Tabs defaultValue="catalog">
        <TabsList>
          <TabsTrigger value="catalog">Каталог</TabsTrigger>
          {(isLibrarian || isTeacher) && <TabsTrigger value="submissions">Фиристодаҳо</TabsTrigger>}
        </TabsList>

        {/* ── CATALOG ── */}
        <TabsContent value="catalog" className="mt-4 space-y-4">
          {/* Filters */}
          <SmartCard className="!p-4">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-[hsl(var(--sm-text-muted))]" />
                <Input placeholder="Ном ё муаллиф..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-9" />
              </div>
              <Select value={catFilter} onValueChange={setCatFilter}>
                <SelectTrigger className="h-9 min-w-[160px] bg-background"><SelectValue placeholder="Категория" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Ҳама категорияҳо</SelectItem>
                  {(categories as any[]).map((c: any) => <SelectItem key={c.id} value={c.id}>{c.name_tg}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={langFilter} onValueChange={setLangFilter}>
                <SelectTrigger className="h-9 min-w-[130px] bg-background"><SelectValue placeholder="Забон" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Ҳама забонҳо</SelectItem>
                  <SelectItem value="tg">Тоҷикӣ</SelectItem>
                  <SelectItem value="ru">Русӣ</SelectItem>
                  <SelectItem value="en">Англисӣ</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </SmartCard>

          {/* Books table */}
          <SmartCard flush>
            {isLoading ? (
              <div className="py-12 text-center text-[12.5px] text-[hsl(var(--sm-text-muted))]">Боркунӣ...</div>
            ) : (books as any[]).length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-16 text-center">
                <BookOpen className="h-12 w-12 text-[hsl(var(--sm-text-subtle))]" />
                <p className="text-sm text-[hsl(var(--sm-text-muted))]">Китоб ёфт нашуд</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="smart-table">
                  <thead>
                    <tr>
                      <th style={{ width: 40 }}>№</th>
                      <th>Унвон</th>
                      <th>Муаллиф</th>
                      <th>Категория</th>
                      <th>Забон</th>
                      {isLibrarian && <th>Ҳолат</th>}
                      <th className="text-right" style={{ width: isLibrarian ? 140 : 90 }}>Амал</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(books as any[]).map((b: any, i) => (
                      <tr key={b.id}>
                        <td className="text-[hsl(var(--sm-text-muted))]">{i + 1}</td>
                        <td>
                          <div className="font-medium">{b.title}</div>
                          {b.isbn && <div className="text-[11px] text-[hsl(var(--sm-text-muted))]">ISBN: {b.isbn}</div>}
                        </td>
                        <td className="text-[hsl(var(--sm-text-body))]">{b.author ?? "—"}</td>
                        <td>{b.category?.name_tg ? <SmartBadge variant="neutral">{b.category.name_tg}</SmartBadge> : "—"}</td>
                        <td><SmartBadge variant="info">{(b.language ?? "tg").toUpperCase()}</SmartBadge></td>
                        {isLibrarian && (
                          <td>
                            <SmartBadge variant={b.is_published ? "success" : "neutral"}>
                              {b.is_published ? "Нашр" : "Пинҳон"}
                            </SmartBadge>
                          </td>
                        )}
                        <td className="text-right">
                          <div className="inline-flex items-center gap-1">
                            {b.file_url ? (
                              <button
                                onClick={() => downloadBook(b)}
                                className="smart-pill bg-[hsl(var(--sm-blue-soft))] text-[hsl(var(--sm-blue))] border-transparent"
                                title="PDF зеркашӣ"
                              >
                                <Download className="h-3 w-3 mr-1" /> PDF
                              </button>
                            ) : (
                              <span className="text-[11px] text-[hsl(var(--sm-text-muted))]">Файл нест</span>
                            )}
                            {isLibrarian && (
                              <>
                                <button
                                  onClick={() => handleTogglePublish(b)}
                                  className="smart-pill bg-[hsl(var(--sm-surface-2))] text-[hsl(var(--sm-text-muted))] border-transparent"
                                  title={b.is_published ? "Пинҳон кардан" : "Нашр кардан"}
                                >
                                  {b.is_published ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                                </button>
                                <button
                                  onClick={() => {
                                    setEditBook(b);
                                    setBookForm({
                                      title: b.title, author: b.author ?? "", isbn: b.isbn ?? "",
                                      description: b.description ?? "", language: b.language ?? "tg",
                                      publish_year: b.publish_year ? String(b.publish_year) : "",
                                      category_id: b.category_id ?? "", is_published: b.is_published,
                                    });
                                    setBookDialog(true);
                                  }}
                                  className="smart-pill bg-[hsl(var(--sm-amber-soft))] text-[hsl(var(--sm-amber))] border-transparent"
                                  title="Таҳрир"
                                >
                                  ✎
                                </button>
                                <button
                                  onClick={() => handleDeleteBook(b)}
                                  className="smart-pill bg-[hsl(var(--sm-rose-soft))] text-[hsl(var(--sm-rose))] border-transparent"
                                  title="Нест кардан"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SmartCard>
        </TabsContent>

        {/* ── SUBMISSIONS ── */}
        {(isLibrarian || isTeacher) && (
          <TabsContent value="submissions" className="mt-4">
            <SmartCard flush>
              {(submissions as any[]).length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-12 text-center">
                  <Upload className="h-10 w-10 text-[hsl(var(--sm-text-subtle))]" />
                  <p className="text-sm text-[hsl(var(--sm-text-muted))]">Фиристода нест</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="smart-table">
                    <thead>
                      <tr>
                        <th style={{ width: 40 }}>№</th>
                        <th>Унвон</th>
                        {isLibrarian && <th>Омӯзгор</th>}
                        <th>Ҳолат</th>
                        <th>Сана</th>
                        <th className="text-right" style={{ width: 140 }}>Амал</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(submissions as any[]).map((s: any, i) => {
                        const st = SUB_STATUS[s.status] ?? { label: s.status, variant: "neutral" as const };
                        const canReview = isLibrarian && ["submitted", "under_review"].includes(s.status);
                        return (
                          <tr key={s.id}>
                            <td className="text-[hsl(var(--sm-text-muted))]">{i + 1}</td>
                            <td className="font-medium">{s.title}</td>
                            {isLibrarian && (
                              <td>{s.teacher?.last_name} {s.teacher?.first_name}</td>
                            )}
                            <td><SmartBadge variant={st.variant}>{st.label}</SmartBadge></td>
                            <td className="text-[11.5px] text-[hsl(var(--sm-text-muted))]">
                              {new Date(s.created_at).toLocaleDateString("tg-TJ")}
                            </td>
                            <td className="text-right">
                              <div className="inline-flex gap-1">
                                {s.file_url && (
                                  <a href={s.file_url} target="_blank" rel="noreferrer"
                                     className="smart-pill bg-[hsl(var(--sm-blue-soft))] text-[hsl(var(--sm-blue))] border-transparent">
                                    <FileText className="h-3 w-3 mr-1" /> PDF
                                  </a>
                                )}
                                {canReview && (
                                  <button
                                    onClick={() => setReviewDialog(s)}
                                    className="smart-pill bg-[hsl(var(--sm-navy))] text-white border-transparent"
                                  >
                                    Кӯрас
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </SmartCard>
          </TabsContent>
        )}
      </Tabs>

      {/* ══════════════════════════════════════════════
          ADD / EDIT BOOK DIALOG
      ══════════════════════════════════════════════ */}
      <Dialog open={bookDialog} onOpenChange={v => { if (!v) { setBookDialog(false); resetBookDialog(); } }}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle>{editBook ? "Китобро таҳрир кардан" : "Китоби нав илова кардан"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-1">
            <div>
              <Label className="text-xs">Унвон *</Label>
              <Input className="h-9 mt-1" value={bookForm.title} onChange={e => setBookForm(p => ({ ...p, title: e.target.value }))} />
            </div>
            <div>
              <Label className="text-xs">Муаллиф</Label>
              <Input className="h-9 mt-1" value={bookForm.author} onChange={e => setBookForm(p => ({ ...p, author: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">Соли нашр</Label>
                <Input className="h-9 mt-1" type="number" placeholder="2024" value={bookForm.publish_year} onChange={e => setBookForm(p => ({ ...p, publish_year: e.target.value }))} />
              </div>
              <div>
                <Label className="text-xs">Забон</Label>
                <Select value={bookForm.language} onValueChange={v => setBookForm(p => ({ ...p, language: v }))}>
                  <SelectTrigger className="h-9 mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tg">Тоҷикӣ</SelectItem>
                    <SelectItem value="ru">Русӣ</SelectItem>
                    <SelectItem value="en">Англисӣ</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-xs">Категория</Label>
              <Select value={bookForm.category_id || "none"} onValueChange={v => setBookForm(p => ({ ...p, category_id: v === "none" ? "" : v }))}>
                <SelectTrigger className="h-9 mt-1"><SelectValue placeholder="Категория интихоб кунед" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Бе категория</SelectItem>
                  {(categories as any[]).map((c: any) => <SelectItem key={c.id} value={c.id}>{c.name_tg}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">ISBN</Label>
              <Input className="h-9 mt-1" placeholder="978-..." value={bookForm.isbn} onChange={e => setBookForm(p => ({ ...p, isbn: e.target.value }))} />
            </div>
            <div>
              <Label className="text-xs">Тавсиф</Label>
              <Textarea className="mt-1" value={bookForm.description} onChange={e => setBookForm(p => ({ ...p, description: e.target.value }))} rows={2} />
            </div>
            <div>
              <Label className="text-xs">Нашр</Label>
              <div className="flex items-center gap-3 mt-1">
                <button
                  type="button"
                  onClick={() => setBookForm(p => ({ ...p, is_published: !p.is_published }))}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${bookForm.is_published ? "bg-primary" : "bg-muted"}`}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${bookForm.is_published ? "translate-x-6" : "translate-x-1"}`} />
                </button>
                <span className="text-sm text-[hsl(var(--sm-text-body))]">{bookForm.is_published ? "Нашршуда" : "Пинҳон"}</span>
              </div>
            </div>
            <div>
              <Label className="text-xs">PDF Файл {editBook ? "(агар иваз кардан хоҳед)" : "*"}</Label>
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
                ) : editBook?.file_url ? (
                  <div className="flex items-center gap-2 text-sm text-[hsl(var(--sm-text-muted))]">
                    <FileText className="h-5 w-5 text-green-500" />
                    <span>Файл мавҷуд аст — барои иваз кардан клик кунед</span>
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
            <Button variant="outline" onClick={() => { setBookDialog(false); resetBookDialog(); }} disabled={bookUploading}>Бекор</Button>
            <Button className="bg-[hsl(var(--sm-navy))] text-white" onClick={handleSaveBook} disabled={bookUploading}>
              {bookUploading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Юкланяпти...</> : editBook ? "Захира" : "Илова кардан"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ══════════════════════════════════════════════
          SUBMIT BOOK DIALOG (Teacher)
      ══════════════════════════════════════════════ */}
      <Dialog open={subDialog} onOpenChange={v => { if (!v) { setSubDialog(false); setSubFile(null); if (subFileRef.current) subFileRef.current.value = ""; } }}>
        <DialogContent className="rounded-2xl max-w-md">
          <DialogHeader><DialogTitle>Китоб юбориш ба китобхона</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs">Унвон *</Label>
              <Input className="h-9 mt-1" value={subForm.title} onChange={e => setSubForm(p => ({ ...p, title: e.target.value }))} />
            </div>
            <div>
              <Label className="text-xs">Тавсиф</Label>
              <Textarea className="mt-1" value={subForm.description} onChange={e => setSubForm(p => ({ ...p, description: e.target.value }))} rows={2} />
            </div>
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
            <Button className="bg-[hsl(var(--sm-navy))] text-white" onClick={handleSubmitBook} disabled={subUploading}>
              {subUploading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Юкланяпти...</> : "Фиристодан"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ══════════════════════════════════════════════
          CATEGORY MANAGER DIALOG
      ══════════════════════════════════════════════ */}
      <Dialog open={catDialog} onOpenChange={setCatDialog}>
        <DialogContent className="rounded-2xl max-w-sm">
          <DialogHeader><DialogTitle>Идоракунии категорияҳо</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="flex gap-2">
              <Input
                className="h-9 flex-1"
                placeholder="Номи категория..."
                value={catName}
                onChange={e => setCatName(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && catName.trim()) addCategory.mutate(catName); }}
              />
              <Button
                size="sm"
                onClick={() => { if (catName.trim()) addCategory.mutate(catName); }}
                disabled={!catName.trim() || addCategory.isPending}
                className="bg-[hsl(var(--sm-navy))] text-white"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <div className="max-h-64 overflow-y-auto space-y-1">
              {(categories as any[]).length === 0 ? (
                <p className="text-[12.5px] text-[hsl(var(--sm-text-muted))] text-center py-4">Категория нест</p>
              ) : (
                (categories as any[]).map((c: any) => (
                  <div key={c.id} className="flex items-center justify-between rounded-lg border border-[hsl(var(--sm-border))] px-3 py-2">
                    <span className="text-sm">{c.name_tg}</span>
                    <button onClick={() => deleteCategory(c)} className="text-[hsl(var(--sm-rose))] hover:opacity-70">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCatDialog(false)}>Ёпиш</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ══════════════════════════════════════════════
          REVIEW SUBMISSION DIALOG
      ══════════════════════════════════════════════ */}
      <Dialog open={!!reviewDialog} onOpenChange={() => { setReviewDialog(null); setReviewNote(""); }}>
        <DialogContent className="rounded-2xl max-w-md">
          <DialogHeader><DialogTitle>Кӯраси фиристода</DialogTitle></DialogHeader>
          {reviewDialog && (
            <div className="space-y-3">
              <div className="rounded-xl border border-[hsl(var(--sm-border))] bg-[hsl(var(--sm-surface-2))] p-3">
                <div className="font-semibold">{reviewDialog.title}</div>
                {reviewDialog.description && <p className="mt-1 text-[12.5px] text-[hsl(var(--sm-text-muted))]">{reviewDialog.description}</p>}
                {reviewDialog.file_url && (
                  <a href={reviewDialog.file_url} target="_blank" rel="noreferrer"
                     className="mt-2 inline-flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm font-medium text-[hsl(var(--sm-blue))] hover:bg-muted transition">
                    <FileText className="h-4 w-4" /> PDF файлни кӯрас кардан
                  </a>
                )}
              </div>
              <div>
                <Label className="text-xs">Шарҳ (ихтиёрӣ)</Label>
                <Textarea rows={3} value={reviewNote} onChange={e => setReviewNote(e.target.value)} className="mt-1" />
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => { setReviewDialog(null); setReviewNote(""); }}>Бекор</Button>
            <Button variant="destructive" disabled={reviewSubmission.isPending}
                    onClick={() => reviewSubmission.mutate({ id: reviewDialog.id, status: "rejected", note: reviewNote })}>
              <XCircle className="h-4 w-4 mr-1" /> Рад
            </Button>
            <Button className="bg-green-600 hover:bg-green-700 text-white" disabled={reviewSubmission.isPending}
                    onClick={() => reviewSubmission.mutate({ id: reviewDialog.id, status: "approved", note: reviewNote })}>
              <CheckCircle className="h-4 w-4 mr-1" /> Тасдиқ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
