import { useState, useRef, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Plus, Search, Download, CheckCircle, BookOpen,
  Upload, FileText, Loader2, Tag, Trash2, Eye,
  CloudUpload, FileUp, Library, Filter, Users, Calendar,
  ArrowUpRight, X, BookMarked
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { SmartBadge } from "@/components/smart";
import { confirmDialog } from "@/lib/confirmDialog";

export default function LibraryPage() {
  const { t } = useTranslation();
  const { user, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const isLibrarian = hasAnyRole(["super_admin", "librarian", "vice_dean"]);

  /* ── State ── */
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [bookDialog, setBookDialog] = useState(false);
  const [editBook, setEditBook] = useState<any>(null);
  
  const [bookForm, setBookForm] = useState({ 
    title: "", author: "", isbn: "", description: "", 
    language: "tg", publish_year: "", category_id: "", is_published: true 
  });
  const [bookFile, setBookFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  /* ── Queries ── */
  const { data: categories = [] } = useQuery({
    queryKey: ["book-categories-v5"],
    queryFn: async () => {
      const { data } = await supabase.from("book_categories").select("*").is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });

  const { data: books = [], isLoading } = useQuery({
    queryKey: ["books-v5", catFilter, search],
    queryFn: async () => {
      let q = supabase.from("books").select("*, category:book_categories(id,name_tg)").is("deleted_at", null).order("created_at", { ascending: false });
      const { data } = await q;
      return data ?? [];
    },
  });

  const filteredBooks = useMemo(() => {
    return books.filter((b: any) => {
      const matchesSearch = !search || b.title.toLowerCase().includes(search.toLowerCase()) || (b.author ?? "").toLowerCase().includes(search.toLowerCase());
      const matchesCat = catFilter === "all" || b.category_id === catFilter;
      return matchesSearch && matchesCat;
    });
  }, [books, search, catFilter]);

  /* ── Handlers ── */
  const handleUpload = async (file: File) => {
    const safeName = file.name.replace(/[^\x00-\x7F]/g, "").replace(/\s+/g, "_").replace(/[^a-zA-Z0-9._-]/g, "");
    const fileName = `${Date.now()}_${safeName || "book"}`;
    const path = `books/${fileName}`;
    const { error: uploadError } = await supabase.storage.from("book-files").upload(path, file);
    if (uploadError) throw uploadError;
    const { data } = supabase.storage.from("book-files").getPublicUrl(path);
    return data.publicUrl;
  };

  const handleSave = async () => {
    if (!bookForm.title.trim()) return toast.error(t('libraryPage.errTitleRequired'));
    setUploading(true);
    try {
      let fileUrl = editBook?.file_url;
      if (bookFile) fileUrl = await handleUpload(bookFile);
      const payload = { ...bookForm, publish_year: bookForm.publish_year ? parseInt(bookForm.publish_year) : null, file_url: fileUrl, isbn: bookForm.isbn || null };
      if (editBook) await supabase.from("books").update(payload).eq("id", editBook.id);
      else await supabase.from("books").insert(payload);
      qc.invalidateQueries({ queryKey: ["books-v5"] });
      setBookDialog(false);
      resetForm();
      toast.success(t('libraryPage.savedSuccess'));
    } catch (e: any) { toast.error(e.message); } finally { setUploading(false); }
  };

  const resetForm = () => {
    setBookForm({ title: "", author: "", isbn: "", description: "", language: "tg", publish_year: "", category_id: "", is_published: true });
    setBookFile(null); setEditBook(null);
  };

  const deleteBook = async (book: any) => {
    const ok = await confirmDialog({ title: t('libraryPage.confirmDeleteTitle'), description: t('libraryPage.confirmDeleteDesc', { title: book.title }), confirmText: t('libraryPage.confirmDeleteBtn') });
    if (!ok) return;
    await supabase.from("books").update({ deleted_at: new Date().toISOString() }).eq("id", book.id);
    qc.invalidateQueries({ queryKey: ["books-v5"] });
    toast.success(t('libraryPage.deletedSuccess'));
  };

  return (
    <div className="space-y-8 max-w-[1600px] mx-auto animate-in fade-in duration-500 pb-20 px-4 md:px-0">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="w-14 h-14 rounded-[1.5rem] bg-indigo-500/10 flex items-center justify-center text-indigo-600 shadow-sm border border-indigo-500/10">
            <Library className="h-8 w-8" />
          </div>
          <div>
            <h1 className="text-3xl font-black tracking-tight text-slate-900 leading-none">{t('libraryPage.title')}</h1>
            <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mt-2 flex items-center gap-2">
              <BookMarked className="h-4 w-4 text-indigo-500" /> {t('libraryPage.subtitle')}
            </p>
          </div>
        </div>
        {isLibrarian && (
          <Button onClick={() => { resetForm(); setBookDialog(true); }} className="h-12 px-8 rounded-2xl bg-indigo-600 text-white font-black text-xs uppercase tracking-widest shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all active:scale-95">
            <Plus className="h-5 w-5 mr-2" /> {t('libraryPage.newBook')}
          </Button>
        )}
      </div>

      {/* Top Filter Bar - Syllabus Style */}
      <div className="bg-white/60 backdrop-blur-xl p-6 rounded-[2.5rem] border border-white shadow-sm grid grid-cols-1 md:grid-cols-3 gap-6 items-end animate-in slide-in-from-top-4 duration-500">
        <div className="space-y-2.5">
          <Label className="text-[10px] font-black uppercase text-slate-400 ml-2 flex items-center gap-2">
            <Search className="h-3.5 w-3.5" /> {t('libraryPage.searchLabel')}
          </Label>
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300" />
            <Input
              placeholder={t('libraryPage.searchPlaceholder')}
              value={search} 
              onChange={e => setSearch(e.target.value)} 
              className="h-12 pl-12 rounded-xl bg-white border-slate-100 font-bold text-xs shadow-none"
            />
          </div>
        </div>
        <div className="space-y-2.5">
          <Label className="text-[10px] font-black uppercase text-slate-400 ml-2 flex items-center gap-2">
            <Tag className="h-3.5 w-3.5" /> {t('libraryPage.categoryLabel')}
          </Label>
          <Select value={catFilter} onValueChange={setCatFilter}>
            <SelectTrigger className="h-12 rounded-xl bg-white border-slate-100 shadow-none text-xs font-bold">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-xl border-none shadow-2xl p-1">
              <SelectItem value="all" className="rounded-lg font-bold">{t('libraryPage.allCategories')}</SelectItem>
              {categories.map((c: any) => <SelectItem key={c.id} value={c.id} className="rounded-lg font-bold">{c.name_tg}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex gap-2">
           <Button variant="ghost" onClick={() => { setCatFilter("all"); setSearch(""); }} className="h-12 px-6 rounded-xl gap-2 font-black text-[10px] uppercase tracking-widest text-slate-400 hover:text-indigo-600 flex-1">
             <X className="h-4 w-4" /> {t('libraryPage.clearBtn')}
           </Button>
           <div className="bg-indigo-50 px-6 h-12 rounded-xl flex items-center justify-center min-w-[80px]">
              <span className="text-xs font-black text-indigo-600">{filteredBooks.length}</span>
           </div>
        </div>
      </div>

      {/* Book Grid - Syllabus Style Cards */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
          {[1,2,3,4,5,6,7,8].map(i => <div key={i} className="h-64 rounded-[3rem] bg-slate-100 animate-pulse" />)}
        </div>
      ) : filteredBooks.length === 0 ? (
        <div className="py-32 text-center space-y-6 bg-white/40 rounded-[3rem] border border-dashed border-slate-200">
           <div className="w-20 h-20 rounded-3xl bg-slate-50 flex items-center justify-center text-slate-200 mx-auto">
             <BookOpen className="h-10 w-10" />
           </div>
           <p className="text-slate-400 font-bold italic text-sm">{t('libraryPage.noBooksFound')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
          {filteredBooks.map((book: any) => (
            <div key={book.id} className="group relative h-72 rounded-[3.5rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/10 hover:border-indigo-500/20 transition-all duration-500 overflow-hidden hover:-translate-y-1">
               {/* Side accent bar like Syllabus */}
               <div className="absolute left-0 top-0 bottom-0 w-2 bg-indigo-500 group-hover:bg-indigo-600 transition-colors" />
               
               <div className="p-10 flex flex-col h-full pl-12">
                  <div className="flex items-start justify-between mb-6">
                    <div className="w-14 h-14 rounded-2xl bg-slate-50 text-indigo-600 flex items-center justify-center border border-slate-100 group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-sm">
                      <FileText className="h-7 w-7" />
                    </div>
                    <SmartBadge variant="info" className="text-[8px] font-black uppercase tracking-widest px-3 py-1">
                      {book.language?.toUpperCase() || "TG"}
                    </SmartBadge>
                  </div>
                  
                  <div className="flex-1">
                    <h3 className="text-lg font-black text-slate-900 leading-snug group-hover:text-indigo-600 transition-colors line-clamp-2">
                      {book.title}
                    </h3>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-2">
                      {book.category?.name_tg || t('libraryPage.generalCategory')}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-6 border-t border-slate-50">
                    <div className="flex items-center gap-3 overflow-hidden">
                       <div className="w-7 h-7 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600 shrink-0">
                         <Users className="h-3.5 w-3.5" />
                       </div>
                       <span className="text-[9px] font-black text-slate-500 truncate">{book.author || t('libraryPage.unknownAuthor')}</span>
                    </div>
                    <div className="flex items-center gap-1">
                       {isLibrarian && (
                         <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); setEditBook(book); setBookForm({ ...book, publish_year: book.publish_year?.toString() || "" }); setBookDialog(true); }} className="h-9 w-9 rounded-xl bg-slate-50 text-slate-400 hover:text-indigo-600 transition-all">
                           <Plus className="h-4 w-4 rotate-45" />
                         </Button>
                       )}
                       <a href={book.file_url} target="_blank" rel="noreferrer" className="h-9 w-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center hover:bg-indigo-600 hover:text-white transition-all">
                         <ArrowUpRight className="h-4 w-4" />
                       </a>
                    </div>
                  </div>
               </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Dialog - Syllabus Style */}
      <Dialog open={bookDialog} onOpenChange={setBookDialog}>
        <DialogContent className="max-w-md p-0 overflow-hidden rounded-[3rem] border-none shadow-2xl bg-white outline-none">
          <div className="p-10 bg-indigo-500/5 border-b border-indigo-500/10 flex flex-col items-center text-center gap-4">
            <div className="w-16 h-16 rounded-[24px] bg-indigo-600 text-white flex items-center justify-center shadow-2xl shadow-indigo-500/20 transform rotate-3">
              <CloudUpload className="h-8 w-8" />
            </div>
            <DialogTitle className="text-lg font-black text-slate-900">{editBook ? t('libraryPage.editDialog') : t('libraryPage.addDialog')}</DialogTitle>
          </div>
          <div className="p-8 space-y-5">
             <div className="space-y-2">
                <Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5">{t('libraryPage.labelTitle')}</Label>
                <Input value={bookForm.title} onChange={e => setBookForm({...bookForm, title: e.target.value})} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs px-4" />
             </div>
             <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                   <Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5">{t('libraryPage.labelAuthor')}</Label>
                   <Input value={bookForm.author} onChange={e => setBookForm({...bookForm, author: e.target.value})} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs px-4" />
                </div>
                <div className="space-y-2">
                   <Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5">{t('libraryPage.labelYear')}</Label>
                   <Input type="number" value={bookForm.publish_year} onChange={e => setBookForm({...bookForm, publish_year: e.target.value})} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs px-4" />
                </div>
             </div>
             <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                   <Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5">{t('libraryPage.labelCategory')}</Label>
                   <Select value={bookForm.category_id} onValueChange={v => setBookForm({...bookForm, category_id: v})}>
                     <SelectTrigger className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs px-4"><SelectValue /></SelectTrigger>
                     <SelectContent className="rounded-xl border-none shadow-2xl p-1">
                       {categories.map((c: any) => <SelectItem key={c.id} value={c.id} className="rounded-lg font-bold">{c.name_tg}</SelectItem>)}
                     </SelectContent>
                   </Select>
                </div>
                <div className="space-y-2">
                   <Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5">{t('libraryPage.labelLanguage')}</Label>
                   <Select value={bookForm.language} onValueChange={v => setBookForm({...bookForm, language: v})}>
                     <SelectTrigger className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs px-4"><SelectValue /></SelectTrigger>
                     <SelectContent className="rounded-xl border-none shadow-2xl p-1">
                       <SelectItem value="tg" className="font-bold">{t('libraryPage.langTg')}</SelectItem>
                       <SelectItem value="ru" className="font-bold">{t('libraryPage.langRu')}</SelectItem>
                       <SelectItem value="en" className="font-bold">{t('libraryPage.langEn')}</SelectItem>
                     </SelectContent>
                   </Select>
                </div>
             </div>
             <div className="space-y-2">
                <Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5">{t('libraryPage.labelFile')}</Label>
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className={cn(
                    "border-2 border-dashed rounded-[2.5rem] p-10 flex flex-col items-center justify-center text-center cursor-pointer transition-all",
                    bookFile ? "border-emerald-500 bg-emerald-50/20" : "border-slate-100 bg-slate-50 hover:bg-slate-100 hover:border-indigo-200"
                  )}
                >
                  {bookFile ? (
                    <div className="space-y-2">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-xl"><CheckCircle className="h-6 w-6" /></div>
                      <p className="font-black text-emerald-700 text-[10px] truncate max-w-[200px]">{bookFile.name}</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <FileUp className="h-8 w-8 text-slate-200 mx-auto" />
                      <p className="font-black text-slate-400 text-[10px] uppercase tracking-widest">{t('libraryPage.uploadHint')}</p>
                    </div>
                  )}
                  <input ref={fileInputRef} type="file" accept=".pdf" className="hidden" onChange={e => setBookFile(e.target.files?.[0] || null)} />
                </div>
             </div>
          </div>
          <DialogFooter className="p-8 bg-slate-50 border-t border-slate-100 gap-3">
            <Button variant="ghost" onClick={() => setBookDialog(false)} className="h-12 px-7 rounded-xl font-black text-[9px] uppercase tracking-widest text-slate-400">{t('libraryPage.cancelBtn')}</Button>
            <Button onClick={handleSave} disabled={uploading} className="h-12 px-10 rounded-xl premium-shadow font-black text-[9px] uppercase tracking-widest bg-indigo-600 text-white flex-1">
              {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : t('libraryPage.saveBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
