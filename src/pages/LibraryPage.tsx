import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Library, Plus, Search, Download, CheckCircle, XCircle, Upload, BookOpen, BarChart3 } from "lucide-react";
import { toast } from "sonner";

const SUB_STATUS: Record<string, { label: string; variant: "default"|"secondary"|"destructive"|"outline" }> = {
  submitted:    { label: "Фиристода", variant: "secondary" },
  under_review: { label: "Дар кӯрас", variant: "outline" },
  approved:     { label: "Тасдиқ",    variant: "default" },
  rejected:     { label: "Рад",       variant: "destructive" },
};

export default function LibraryPage() {
  const { user, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const isLibrarian = hasAnyRole(["super_admin", "librarian"]);
  const isTeacher   = hasAnyRole(["teacher"]);

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [bookDialog, setBookDialog] = useState(false);
  const [subDialog, setSubDialog] = useState(false);
  const [reviewDialog, setReviewDialog] = useState<any>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [bookForm, setBookForm] = useState({ title: "", author: "", isbn: "", description: "", language: "tg", publish_year: "", category_id: "", is_public: true });
  const [subForm, setSubForm] = useState({ title: "", description: "", file_url: "" });

  const { data: categories = [] } = useQuery({
    queryKey: ["book-categories"],
    queryFn: async () => {
      const { data } = await supabase.from("book_categories").select("*").is("deleted_at", null);
      return data ?? [];
    },
  });

  const { data: books = [], isLoading } = useQuery({
    queryKey: ["books", catFilter, search],
    queryFn: async () => {
      let q = supabase.from("books").select("*, category:book_categories(name_tg)").is("deleted_at", null).order("title");
      if (catFilter !== "all") q = q.eq("category_id", catFilter);
      const { data } = await q;
      return (data ?? []).filter(b => !search || b.title.toLowerCase().includes(search.toLowerCase()) || b.author?.toLowerCase().includes(search.toLowerCase()));
    },
  });

  const { data: submissions = [] } = useQuery({
    queryKey: ["book-submissions"],
    queryFn: async () => {
      let q = supabase.from("teacher_book_submissions").select(`*, teacher:profiles!teacher_book_submissions_teacher_id_fkey(first_name,last_name)`).order("created_at", { ascending: false });
      if (!isLibrarian) q = q.eq("teacher_id", user!.id);
      const { data } = await q;
      return data ?? [];
    },
    enabled: isLibrarian || isTeacher,
  });

  const { data: downloadStats = [] } = useQuery({
    queryKey: ["download-stats"],
    queryFn: async () => {
      const { data } = await supabase.from("book_download_logs").select("book_id, books(title)");
      const counts: Record<string, { title: string; count: number }> = {};
      (data ?? []).forEach((d: any) => {
        if (!counts[d.book_id]) counts[d.book_id] = { title: d.books?.title ?? "—", count: 0 };
        counts[d.book_id].count++;
      });
      return Object.entries(counts).sort((a, b) => b[1].count - a[1].count).slice(0, 10);
    },
    enabled: isLibrarian,
  });

  const addBook = useMutation({
    mutationFn: async (v: typeof bookForm) => {
      const { is_public, ...rest } = v;
      const { error } = await supabase.from("books").insert({ ...rest, publish_year: v.publish_year ? +v.publish_year : null, category_id: v.category_id || null, is_published: is_public } as any);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["books"] }); setBookDialog(false); toast.success("Китоб илова шуд"); setBookForm({ title: "", author: "", isbn: "", description: "", language: "tg", publish_year: "", category_id: "", is_public: true }); },
    onError: () => toast.error("Хато"),
  });

  const submitBook = useMutation({
    mutationFn: async (v: typeof subForm) => {
      const { error } = await supabase.from("teacher_book_submissions").insert({ ...v, teacher_id: user!.id });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["book-submissions"] }); setSubDialog(false); toast.success("Ирсол шуд"); setSubForm({ title: "", description: "", file_url: "" }); },
    onError: () => toast.error("Хато"),
  });

  const reviewSubmission = useMutation({
    mutationFn: async ({ id, status, note }: { id: string; status: string; note: string }) => {
      const { error } = await supabase.from("teacher_book_submissions").update({ status: status as any, review_notes: note || null, reviewed_by: user!.id, reviewed_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["book-submissions"] }); setReviewDialog(null); setReviewNote(""); toast.success("Қарор сабт шуд"); },
    onError: () => toast.error("Хато"),
  });

  const downloadBook = async (book: any) => {
    if (!book.file_url) return toast.info("Файл мавҷуд нест");
    await supabase.from("book_download_logs").insert({ book_id: book.id, user_id: user!.id });
    window.open(book.file_url, "_blank");
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl">
      <div className="flex items-center gap-3">
        <Library className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Китобхона</h1>
      </div>

      <Tabs defaultValue="catalog">
        <TabsList>
          <TabsTrigger value="catalog"><BookOpen className="h-3.5 w-3.5 mr-1" />Каталог</TabsTrigger>
          {(isLibrarian || isTeacher) && <TabsTrigger value="submissions"><Upload className="h-3.5 w-3.5 mr-1" />Фиристодаҳо</TabsTrigger>}
          {isLibrarian && <TabsTrigger value="stats"><BarChart3 className="h-3.5 w-3.5 mr-1" />Омор</TabsTrigger>}
        </TabsList>

        {/* CATALOG */}
        <TabsContent value="catalog" className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-48">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Ҷустуҷӯи китоб…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Select value={catFilter} onValueChange={setCatFilter}>
              <SelectTrigger className="w-44"><SelectValue placeholder="Категория" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Ҳама</SelectItem>
                {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name_tg}</SelectItem>)}
              </SelectContent>
            </Select>
            {isLibrarian && <Button onClick={() => setBookDialog(true)}><Plus className="h-4 w-4 mr-1" />Китоб илова</Button>}
            {isTeacher && <Button variant="outline" onClick={() => setSubDialog(true)}><Upload className="h-4 w-4 mr-1" />Китоб юборидан</Button>}
          </div>

          {isLoading ? <p className="text-muted-foreground">Боркунӣ…</p> : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {books.map(b => (
                <Card key={b.id} className="flex flex-col">
                  <CardContent className="pt-4 flex-1 space-y-2">
                    {b.cover_url && <img src={b.cover_url} alt={b.title} className="w-full h-32 object-cover rounded" />}
                    <p className="font-semibold text-sm leading-snug">{b.title}</p>
                    {b.author && <p className="text-xs text-muted-foreground">{b.author}</p>}
                    <div className="flex items-center gap-2 flex-wrap">
                      {b.category && <Badge variant="secondary" className="text-xs">{b.category.name_tg}</Badge>}
                      <Badge variant="outline" className="text-xs">{b.language.toUpperCase()}</Badge>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Download className="h-3 w-3" />{b.downloads_count} бор
                    </div>
                  </CardContent>
                  <div className="px-4 pb-4">
                    <Button size="sm" className="w-full" variant={b.file_url ? "default" : "outline"} onClick={() => downloadBook(b)} disabled={!b.file_url}>
                      <Download className="h-3.5 w-3.5 mr-1" />{b.file_url ? "Зеркашӣ" : "Файл нест"}
                    </Button>
                  </div>
                </Card>
              ))}
              {books.length === 0 && <p className="col-span-full text-center text-muted-foreground py-8">Китоб нест</p>}
            </div>
          )}
        </TabsContent>

        {/* SUBMISSIONS */}
        {(isLibrarian || isTeacher) && (
          <TabsContent value="submissions">
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Унвон</TableHead>
                    {isLibrarian && <TableHead>Омӯзгор</TableHead>}
                    <TableHead>Ҳолат</TableHead>
                    <TableHead>Сана</TableHead>
                    {isLibrarian && <TableHead>Амал</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {submissions.length === 0 ? (
                    <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">Фиристода нест</TableCell></TableRow>
                  ) : submissions.map((s: any) => {
                    const st = SUB_STATUS[s.status];
                    return (
                      <TableRow key={s.id}>
                        <TableCell className="font-medium">{s.title}</TableCell>
                        {isLibrarian && <TableCell>{s.teacher?.last_name} {s.teacher?.first_name}</TableCell>}
                        <TableCell><Badge variant={st?.variant ?? "secondary"} className="text-xs">{st?.label}</Badge></TableCell>
                        <TableCell className="text-xs text-muted-foreground">{new Date(s.created_at).toLocaleDateString("tg-TJ")}</TableCell>
                        {isLibrarian && (
                          <TableCell>
                            {s.status === "submitted" || s.status === "under_review" ? (
                              <Button size="sm" variant="outline" onClick={() => setReviewDialog(s)}>Кӯрас</Button>
                            ) : null}
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>
        )}

        {/* STATS */}
        {isLibrarian && (
          <TabsContent value="stats">
            <Card>
              <CardHeader><CardTitle className="text-base">10 китоби бештар зеркашидашуда</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {downloadStats.map(([id, { title, count }], i) => (
                    <div key={id} className="flex items-center gap-3">
                      <span className="text-muted-foreground text-sm w-5">{i + 1}.</span>
                      <span className="flex-1 text-sm">{title}</span>
                      <Badge variant="secondary">{count} бор</Badge>
                    </div>
                  ))}
                  {downloadStats.length === 0 && <p className="text-muted-foreground text-sm">Омор нест</p>}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      {/* Add Book Dialog */}
      <Dialog open={bookDialog} onOpenChange={setBookDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Китоб илова кардан</DialogTitle></DialogHeader>
          <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
            <div><Label>Унвон *</Label><Input value={bookForm.title} onChange={e => setBookForm(p => ({ ...p, title: e.target.value }))} /></div>
            <div><Label>Муаллиф</Label><Input value={bookForm.author} onChange={e => setBookForm(p => ({ ...p, author: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>ISBN</Label><Input value={bookForm.isbn} onChange={e => setBookForm(p => ({ ...p, isbn: e.target.value }))} /></div>
              <div><Label>Соли нашр</Label><Input type="number" value={bookForm.publish_year} onChange={e => setBookForm(p => ({ ...p, publish_year: e.target.value }))} /></div>
            </div>
            <div>
              <Label>Забон</Label>
              <Select value={bookForm.language} onValueChange={v => setBookForm(p => ({ ...p, language: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="tg">Тоҷикӣ</SelectItem>
                  <SelectItem value="ru">Русӣ</SelectItem>
                  <SelectItem value="en">Англисӣ</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Категория</Label>
              <Select value={bookForm.category_id} onValueChange={v => setBookForm(p => ({ ...p, category_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Интихоб…" /></SelectTrigger>
                <SelectContent>
                  {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name_tg}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div><Label>Тавсиф</Label><Textarea value={bookForm.description} onChange={e => setBookForm(p => ({ ...p, description: e.target.value }))} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBookDialog(false)}>Бекор</Button>
            <Button onClick={() => { if (!bookForm.title) return; addBook.mutate(bookForm); }}>Захира</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Submit Book Dialog */}
      <Dialog open={subDialog} onOpenChange={setSubDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Китоб юбориш ба китобхона</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Унвон *</Label><Input value={subForm.title} onChange={e => setSubForm(p => ({ ...p, title: e.target.value }))} /></div>
            <div><Label>URL файл *</Label><Input value={subForm.file_url} onChange={e => setSubForm(p => ({ ...p, file_url: e.target.value }))} placeholder="https://…" /></div>
            <div><Label>Тавсиф</Label><Textarea value={subForm.description} onChange={e => setSubForm(p => ({ ...p, description: e.target.value }))} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSubDialog(false)}>Бекор</Button>
            <Button onClick={() => { if (!subForm.title || !subForm.file_url) return; submitBook.mutate(subForm); }}>Фиристодан</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Review Dialog */}
      <Dialog open={!!reviewDialog} onOpenChange={() => setReviewDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Фиристодаро кӯрас кардан</DialogTitle></DialogHeader>
          {reviewDialog && (
            <div className="space-y-3">
              <div className="p-3 rounded bg-muted/40 text-sm"><p className="font-medium">{reviewDialog.title}</p></div>
              {reviewDialog.file_url && <a href={reviewDialog.file_url} target="_blank" rel="noreferrer" className="text-sm text-primary underline">Файлро кушодан</a>}
              <div><Label>Изоҳ</Label><Textarea value={reviewNote} onChange={e => setReviewNote(e.target.value)} rows={2} /></div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewDialog(null)}>Бекор</Button>
            <Button variant="destructive" onClick={() => reviewSubmission.mutate({ id: reviewDialog.id, status: "rejected", note: reviewNote })}><XCircle className="h-3.5 w-3.5 mr-1" />Рад</Button>
            <Button className="bg-green-600 hover:bg-green-700" onClick={() => reviewSubmission.mutate({ id: reviewDialog.id, status: "approved", note: reviewNote })}><CheckCircle className="h-3.5 w-3.5 mr-1" />Тасдиқ</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
