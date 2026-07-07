import { useState, useRef, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  Plus, Search, CheckCircle, BookOpen, FileText, Loader2,
  Trash2, CloudUpload, FileUp, Brain, Database, ArrowUpRight,
  X, Sparkles, Hash, Activity, Zap, Clock, Shield,
  BarChart3, RefreshCw, GitBranch, LayoutDashboard,
  ChevronRight, TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/confirmDialog";

const LANG_LABEL: Record<string, string> = { tg: "Тоҷикӣ", ru: "Русӣ", en: "Англисӣ" };
const CAT_COLORS = [
  "hsl(217 91% 60%)", "hsl(258 90% 66%)", "hsl(160 84% 39%)",
  "hsl(38 92% 50%)",  "hsl(347 89% 61%)", "hsl(187 85% 45%)",
];
const a = (col: string, o: string) => col.replace(")", ` / ${o})`);

type Mod = "system" | "sources" | "rag" | "search" | "permissions" | "collections" | "analytics";

const AI_FEATURES = [
  { name: "Semantic Search",     icon: Search,    roles: ["super_admin","librarian","vice_dean","dean","teacher"] },
  { name: "RAG Document Chat",   icon: Brain,     roles: ["super_admin","librarian"] },
  { name: "Citation Generator",  icon: Hash,      roles: ["super_admin","librarian","teacher"] },
  { name: "Knowledge Analytics", icon: BarChart3, roles: ["super_admin","rector","librarian"] },
  { name: "Re-index Trigger",    icon: RefreshCw, roles: ["super_admin","librarian"] },
  { name: "Source Management",   icon: Database,  roles: ["super_admin","librarian"] },
];
const ALL_ROLES = ["super_admin","rector","dean","vice_dean","librarian","teacher","student"];
const ROLE_SHORT: Record<string,string> = {
  super_admin:"S.Adm", rector:"Ректор", dean:"Декан",
  vice_dean:"Муовин", librarian:"Китобдор", teacher:"Омӯзгор", student:"Донишҷӯ",
};
const ROLE_FULL: Record<string,string> = {
  super_admin:"Супер Маъмур", rector:"Ректор", dean:"Декан",
  vice_dean:"Муовини Декан", librarian:"Китобдор", teacher:"Омӯзгор", student:"Донишҷӯ",
};

const TABS: { id: Mod; label: string; icon: React.ElementType }[] = [
  { id: "system",      label: "Система",    icon: LayoutDashboard },
  { id: "sources",     label: "Манбаҳо",    icon: Database        },
  { id: "collections", label: "Коллексия",  icon: GitBranch       },
  { id: "rag",         label: "RAG",        icon: Activity        },
  { id: "search",      label: "Ҷустуҷӯ",   icon: Sparkles        },
  { id: "permissions", label: "Иҷозат",     icon: Shield          },
  { id: "analytics",   label: "Аналитика",  icon: BarChart3       },
];

export default function LibraryPage() {
  const { hasAnyRole } = useAuth();
  const qc             = useQueryClient();
  const isLib          = hasAnyRole(["super_admin","librarian","vice_dean"]);

  const [mod, setMod]         = useState<Mod>("system");
  const [searchQ, setSearchQ] = useState("");
  const [testQ, setTestQ]     = useState("");
  const [srcFilter, setSrcFilter] = useState("all");
  const [bookDialog, setBookDialog] = useState(false);
  const [editBook, setEditBook]     = useState<any>(null);
  const [bookForm, setBookForm]     = useState({
    title:"", author:"", isbn:"", description:"",
    language:"tg", publish_year:"", category_id:"", is_published:true,
  });
  const [bookFile, setBookFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  /* ── Queries ── */
  const { data: categories = [] } = useQuery({
    queryKey: ["book-categories-v5"],
    queryFn: async () => {
      const { data } = await supabase.from("book_categories").select("*").is("deleted_at",null).order("name_tg");
      return data ?? [];
    },
  });
  const { data: books = [], isLoading } = useQuery({
    queryKey: ["books-v5"],
    queryFn: async () => {
      const { data } = await supabase.from("books")
        .select("*, category:book_categories(id,name_tg)")
        .is("deleted_at",null).order("created_at",{ ascending:false });
      return data ?? [];
    },
  });

  /* ── Derived ── */
  const bks     = books as any[];
  const cats    = categories as any[];
  const total   = bks.length;
  const indexed = bks.filter(b => b.file_url).length;
  const pending = bks.filter(b => !b.file_url).length;
  const health  = Math.round(indexed / Math.max(total,1) * 100);

  const filteredSrc = useMemo(() => {
    let r = bks;
    if (searchQ.trim()) { const q = searchQ.toLowerCase(); r = r.filter(b => b.title?.toLowerCase().includes(q) || (b.author??"").toLowerCase().includes(q)); }
    if (srcFilter === "__indexed__") r = r.filter(b => b.file_url);
    else if (srcFilter === "__pending__") r = r.filter(b => !b.file_url);
    else if (srcFilter !== "all") r = r.filter(b => b.category_id === srcFilter);
    return r;
  }, [bks, searchQ, srcFilter]);

  const testResults = useMemo(() => {
    if (!testQ.trim()) return [];
    const q = testQ.toLowerCase();
    return bks.filter(b => b.file_url).map(b => {
      let score = 0;
      if (b.title?.toLowerCase().includes(q)) score += 60;
      if ((b.author??"").toLowerCase().includes(q)) score += 20;
      if (b.category?.name_tg?.toLowerCase().includes(q)) score += 20;
      if ((b.description??"").toLowerCase().includes(q)) score += 30;
      return { ...b, score: Math.min(score, 95) };
    }).filter(b => b.score > 0).sort((x,y) => y.score - x.score);
  }, [bks, testQ]);

  /* ── Handlers ── */
  const handleUpload = async (file: File) => {
    const safe = file.name.replace(/[^\x00-\x7F]/g,"").replace(/\s+/g,"_").replace(/[^a-zA-Z0-9._-]/g,"");
    const path = `books/${Date.now()}_${safe || "book"}`;
    const { error } = await supabase.storage.from("book-files").upload(path, file);
    if (error) throw error;
    return supabase.storage.from("book-files").getPublicUrl(path).data.publicUrl;
  };
  const handleSave = async () => {
    if (!bookForm.title.trim()) return toast.error("Номи китобро дохил кунед");
    setUploading(true);
    try {
      let fileUrl = editBook?.file_url;
      if (bookFile) fileUrl = await handleUpload(bookFile);
      const payload = { ...bookForm, publish_year: bookForm.publish_year ? parseInt(bookForm.publish_year) : null, file_url: fileUrl, isbn: bookForm.isbn || null };
      if (editBook) await supabase.from("books").update(payload).eq("id", editBook.id);
      else await supabase.from("books").insert(payload);
      qc.invalidateQueries({ queryKey: ["books-v5"] });
      setBookDialog(false); resetForm();
      toast.success("Захира ба пойгоҳи дониш илова шуд");
    } catch (e: any) { toast.error(e.message); }
    finally { setUploading(false); }
  };
  const resetForm = () => {
    setBookForm({ title:"", author:"", isbn:"", description:"", language:"tg", publish_year:"", category_id:"", is_published:true });
    setBookFile(null); setEditBook(null);
  };
  const deleteBook = async (book: any) => {
    const ok = await confirmDialog({ title:"Ҳазф кардан", description:`«${book.title}» нест карда мешавад?`, confirmText:"Ҳазф кардан" });
    if (!ok) return;
    await supabase.from("books").update({ deleted_at: new Date().toISOString() }).eq("id", book.id);
    qc.invalidateQueries({ queryKey: ["books-v5"] });
    toast.success("Китоб ҳазф шуд");
  };
  const openEdit = (b: any) => { setEditBook(b); setBookForm({ ...b, publish_year: b.publish_year?.toString() || "" }); setBookDialog(true); };

  /* ════════════════════════════════ RENDER ═══════════════════════════════ */
  return (
    <div className="-mx-4 md:-mx-7 -my-5 md:-my-7 flex flex-col"
      style={{ height:"calc(100vh - 56px)", overflow:"hidden", backgroundColor:"hsl(var(--background))" }}>

      {/* ══ HEADER: title + status dots + action (одна строка) ══ */}
      <div style={{ flexShrink:0, backgroundColor:"hsl(222 47% 11%)", padding:"0 18px", display:"flex", alignItems:"center", gap:14, height:46, borderBottom:"1px solid rgba(255,255,255,0.07)" }}>
        <div style={{ display:"flex", alignItems:"center", gap:7 }}>
          <Brain style={{ width:14, height:14, color:"hsl(258 90% 75%)" }} />
          <span style={{ fontSize:13, fontWeight:800, color:"#fff", letterSpacing:"-0.01em" }}>Knowledge OS</span>
        </div>
        <div style={{ width:1, height:14, background:"rgba(255,255,255,0.12)", flexShrink:0 }} />
        <div style={{ display:"flex", alignItems:"center", gap:12, flex:1, minWidth:0, overflow:"hidden" }}>
          {[
            { col:"hsl(160 84% 39%)", text:"RAG · Онлайн", pulse:true },
            { col:"hsl(217 91% 60%)", text:`${total} манба`,            pulse:false },
            { col:"hsl(258 90% 66%)", text:`${indexed} индексланган`,   pulse:false },
            { col:health>=70?"hsl(160 84% 39%)":"hsl(38 92% 50%)", text:`Саломатӣ ${health}%`, pulse:false },
          ].map((s,i) => (
            <div key={i} style={{ display:"flex", alignItems:"center", gap:5, flexShrink:0 }}>
              <div style={{ width:5, height:5, borderRadius:"50%", background:s.col, flexShrink:0 }}
                className={s.pulse ? "animate-pulse" : ""} />
              <span style={{ fontSize:11, color:"rgba(255,255,255,0.5)", fontWeight:600, whiteSpace:"nowrap" }}>{s.text}</span>
            </div>
          ))}
        </div>
        {isLib && (
          <button onClick={() => { resetForm(); setBookDialog(true); }}
            style={{ display:"flex", alignItems:"center", gap:5, padding:"5px 12px", borderRadius:7, background:"hsl(217 91% 60%)", color:"#fff", border:"none", cursor:"pointer", fontSize:11.5, fontWeight:700, flexShrink:0 }}>
            <Plus style={{ width:11, height:11 }} /> Манба илова
          </button>
        )}
      </div>

      {/* ══ TAB STRIP (одна строка навигации) ══ */}
      <div style={{ flexShrink:0, backgroundColor:"hsl(var(--card))", borderBottom:"1px solid hsl(var(--border))", padding:"0 18px", display:"flex", alignItems:"center", gap:2, height:42, overflowX:"auto" }}
        className="no-scrollbar">
        {TABS.map(tab => {
          const active = mod === tab.id;
          const Icon   = tab.icon;
          return (
            <button key={tab.id} onClick={() => setMod(tab.id)}
              style={{ display:"flex", alignItems:"center", gap:6, padding:"0 13px", height:42, borderRadius:0, border:"none", cursor:"pointer", flexShrink:0,
                background:"transparent",
                borderBottom: active ? "2px solid hsl(258 90% 66%)" : "2px solid transparent",
                transition:"border-color 0.15s, color 0.15s" }}>
              <Icon style={{ width:13, height:13, color: active ? "hsl(258 90% 66%)" : "hsl(var(--muted-foreground))", transition:"color 0.15s" }} />
              <span style={{ fontSize:12.5, fontWeight:700, color: active ? "hsl(258 90% 66%)" : "hsl(var(--muted-foreground))", transition:"color 0.15s", whiteSpace:"nowrap" }}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* ══ CONTENT AREA (весь оставшийся экран) ══ */}
      <div className="flex-1 overflow-y-auto" style={{ padding:"20px 20px 36px" }}>

        {/* ════ СИСТЕМА ════ */}
        {mod === "system" && (
          <div style={{ display:"flex", flexDirection:"column", gap:14, maxWidth:1100 }}>
            <div>
              <p style={{ fontSize:9.5, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.1em", color:"hsl(var(--muted-foreground))", marginBottom:3 }}>AI Knowledge Operating System</p>
              <h1 style={{ fontSize:18, fontWeight:800, color:"hsl(var(--foreground))" }}>Панели идораи дониш</h1>
            </div>

            {/* 4 KPI */}
            <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:10 }}>
              {[
                { label:"Манбаҳои дониш",  value:total,      sub:`${cats.length} категория`,  col:"hsl(217 91% 60%)", icon:Database  },
                { label:"AI Индексланган", value:indexed,    sub:`${health}% фарогирӣ`,        col:"hsl(160 84% 39%)", icon:Brain     },
                { label:"Дар навбат",       value:pending,    sub:"Индексация лозим",            col:pending>0?"hsl(38 92% 50%)":"hsl(160 84% 39%)", icon:Clock },
                { label:"Саломатии RAG",    value:`${health}%`, sub:"Омодагии AI",             col:"hsl(258 90% 66%)", icon:Activity  },
              ].map(s => (
                <div key={s.label} style={{ padding:"14px 16px", borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))" }}>
                  <div style={{ display:"flex", justifyContent:"space-between", marginBottom:10 }}>
                    <div style={{ width:34, height:34, borderRadius:9, background:a(s.col,"0.12"), display:"flex", alignItems:"center", justifyContent:"center" }}>
                      <s.icon style={{ width:15, height:15, color:s.col }} />
                    </div>
                    <div style={{ width:6, height:6, borderRadius:"50%", background:s.col, marginTop:4 }} />
                  </div>
                  <p style={{ fontSize:28, fontWeight:800, color:"hsl(var(--foreground))", lineHeight:1 }}>{s.value}</p>
                  <p style={{ fontSize:12, fontWeight:700, color:"hsl(var(--foreground))", marginTop:6 }}>{s.label}</p>
                  <p style={{ fontSize:10.5, color:"hsl(var(--muted-foreground))", marginTop:2 }}>{s.sub}</p>
                </div>
              ))}
            </div>

            {/* Pipeline + Quick Actions */}
            <div style={{ display:"grid", gridTemplateColumns:"1.6fr 0.4fr", gap:12 }}>
              {/* RAG Pipeline */}
              <div style={{ borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", overflow:"hidden" }}>
                <div style={{ padding:"10px 16px", borderBottom:"1px solid hsl(var(--border))", background:"hsl(var(--muted)/0.25)", display:"flex", alignItems:"center", gap:7 }}>
                  <Activity style={{ width:13, height:13, color:"hsl(var(--muted-foreground))" }} />
                  <span style={{ fontSize:12.5, fontWeight:700, color:"hsl(var(--foreground))" }}>Конвейери RAG</span>
                </div>
                <div style={{ padding:"16px" }}>
                  <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:0, marginBottom:18 }}>
                    {[
                      { stage:"Манба",    count:total,   col:"hsl(217 91% 60%)", done:true     },
                      { stage:"Коркард",  count:indexed, col:"hsl(258 90% 66%)", done:indexed>0 },
                      { stage:"Индекс",   count:indexed, col:"hsl(160 84% 39%)", done:indexed>0 },
                      { stage:"AI Омода", count:indexed, col:"hsl(160 84% 39%)", done:indexed>0 },
                    ].map((p, i, arr) => (
                      <div key={p.stage} style={{ display:"flex", alignItems:"center" }}>
                        <div style={{ flex:1, textAlign:"center" }}>
                          <div style={{ width:42, height:42, borderRadius:11, margin:"0 auto 7px",
                            background:p.done ? a(p.col,"0.14") : "hsl(var(--muted)/0.4)",
                            border:`1.5px solid ${p.done ? a(p.col,"0.35") : "hsl(var(--border))"}`,
                            display:"flex", alignItems:"center", justifyContent:"center" }}>
                            {p.done
                              ? <CheckCircle style={{ width:16, height:16, color:p.col }} />
                              : <Clock style={{ width:16, height:16, color:"hsl(var(--muted-foreground))" }} />}
                          </div>
                          <p style={{ fontSize:11, fontWeight:600, color:p.done?"hsl(var(--foreground))":"hsl(var(--muted-foreground))" }}>{p.stage}</p>
                          <p style={{ fontSize:14, fontWeight:800, color:p.col, marginTop:1 }}>{p.count}</p>
                        </div>
                        {i < arr.length-1 && <div style={{ width:20, height:2, background:"hsl(var(--border))", marginTop:-14, flexShrink:0 }} />}
                      </div>
                    ))}
                  </div>
                  <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                    {cats.slice(0,5).map((cat, idx) => {
                      const cnt = bks.filter(b => b.category_id===cat.id).length;
                      const ai  = bks.filter(b => b.category_id===cat.id && b.file_url).length;
                      const col = CAT_COLORS[idx%CAT_COLORS.length];
                      const pct = Math.round(ai/Math.max(cnt,1)*100);
                      return (
                        <div key={cat.id}>
                          <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
                            <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                              <div style={{ width:5, height:5, borderRadius:2, background:col }} />
                              <span style={{ fontSize:12, fontWeight:600, color:"hsl(var(--foreground))" }}>{cat.name_tg}</span>
                            </div>
                            <span style={{ fontSize:10.5, color:"hsl(var(--muted-foreground))" }}>{ai}/{cnt} · {pct}%</span>
                          </div>
                          <div style={{ height:5, borderRadius:3, background:"hsl(var(--muted)/0.5)" }}>
                            <div style={{ height:"100%", borderRadius:3, background:col, width:`${pct}%`, minWidth:pct>0?5:0 }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Quick Actions */}
              <div style={{ borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", overflow:"hidden" }}>
                <div style={{ padding:"10px 14px", borderBottom:"1px solid hsl(var(--border))", background:"hsl(var(--muted)/0.25)", display:"flex", alignItems:"center", gap:7 }}>
                  <Zap style={{ width:13, height:13, color:"hsl(var(--muted-foreground))" }} />
                  <span style={{ fontSize:12.5, fontWeight:700, color:"hsl(var(--foreground))" }}>Зуд</span>
                </div>
                <div style={{ padding:"8px" }}>
                  {([
                    { label:"Манбаҳо",  m:"sources" as Mod,     col:"hsl(217 91% 60%)", I:Database   },
                    { label:"Ҷустуҷӯ",  m:"search" as Mod,      col:"hsl(258 90% 66%)", I:Sparkles   },
                    { label:"RAG",       m:"rag" as Mod,         col:"hsl(160 84% 39%)", I:Activity   },
                    { label:"Иҷозат",   m:"permissions" as Mod, col:"hsl(38 92% 50%)",  I:Shield     },
                    { label:"Аналитика",m:"analytics" as Mod,   col:"hsl(347 89% 61%)", I:BarChart3  },
                  ] as const).map(qa => (
                    <button key={qa.m} onClick={() => setMod(qa.m)}
                      style={{ display:"flex", alignItems:"center", gap:8, width:"100%", padding:"8px 10px", borderRadius:8, marginBottom:3, border:"none", cursor:"pointer", background:a(qa.col,"0.07") }}>
                      <div style={{ width:26, height:26, borderRadius:7, background:a(qa.col,"0.14"), display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                        <qa.I style={{ width:11, height:11, color:qa.col }} />
                      </div>
                      <span style={{ fontSize:12, fontWeight:600, color:"hsl(var(--foreground))", flex:1, textAlign:"left" }}>{qa.label}</span>
                      <ChevronRight style={{ width:10, height:10, color:"hsl(var(--muted-foreground))" }} />
                    </button>
                  ))}
                  {isLib && (
                    <button onClick={() => { resetForm(); setBookDialog(true); }}
                      style={{ display:"flex", alignItems:"center", gap:8, width:"100%", padding:"8px 10px", borderRadius:8, marginTop:2, border:"2px dashed hsl(var(--border))", cursor:"pointer", background:"transparent" }}>
                      <div style={{ width:26, height:26, borderRadius:7, background:"hsl(217 91% 60% / 0.1)", display:"flex", alignItems:"center", justifyContent:"center" }}>
                        <Plus style={{ width:11, height:11, color:"hsl(217 91% 60%)" }} />
                      </div>
                      <span style={{ fontSize:12, fontWeight:600, color:"hsl(var(--muted-foreground))" }}>Манба илова</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Recent */}
            <div style={{ borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", overflow:"hidden" }}>
              <div style={{ padding:"10px 16px", borderBottom:"1px solid hsl(var(--border))", background:"hsl(var(--muted)/0.25)", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
                <div style={{ display:"flex", alignItems:"center", gap:7 }}>
                  <Clock style={{ width:12, height:12, color:"hsl(var(--muted-foreground))" }} />
                  <span style={{ fontSize:12.5, fontWeight:700, color:"hsl(var(--foreground))" }}>Охирин захираҳо</span>
                </div>
                <button onClick={() => setMod("sources")}
                  style={{ fontSize:11, color:"hsl(217 91% 60%)", fontWeight:700, border:"none", background:"none", cursor:"pointer", display:"flex", alignItems:"center", gap:3 }}>
                  Ҳамаи {total} <ChevronRight style={{ width:11, height:11 }} />
                </button>
              </div>
              <div style={{ display:"grid", gridTemplateColumns:"repeat(2,1fr)" }}>
                {bks.slice(0,8).map((book, idx) => {
                  const ci  = cats.findIndex(c => c.id===book.category_id);
                  const col = CAT_COLORS[ci>=0 ? ci%CAT_COLORS.length : idx%CAT_COLORS.length];
                  const isLast = idx >= bks.slice(0,8).length - 2;
                  return (
                    <div key={book.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"9px 16px",
                      borderBottom: isLast ? "none" : "1px solid hsl(var(--border)/0.5)",
                      borderRight: idx%2===0 ? "1px solid hsl(var(--border)/0.5)" : "none" }}>
                      <div style={{ width:4, height:30, borderRadius:2, flexShrink:0, background:col }} />
                      <div style={{ width:26, height:26, borderRadius:7, flexShrink:0, background:book.file_url?"hsl(160 84% 39% / 0.12)":a(col,"0.12"), display:"flex", alignItems:"center", justifyContent:"center" }}>
                        {book.file_url ? <Brain style={{ width:11, height:11, color:"hsl(160 84% 39%)" }} /> : <BookOpen style={{ width:11, height:11, color:col }} />}
                      </div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <p className="truncate" style={{ fontSize:12.5, fontWeight:700, color:"hsl(var(--foreground))" }}>{book.title}</p>
                        <p style={{ fontSize:10.5, color:"hsl(var(--muted-foreground))" }}>{book.author||"—"}</p>
                      </div>
                      {book.file_url
                        ? <span style={{ fontSize:9.5, fontWeight:800, padding:"2px 6px", borderRadius:4, background:"hsl(160 84% 39% / 0.1)", color:"hsl(160 84% 39%)", flexShrink:0 }}>AI</span>
                        : <span style={{ fontSize:9.5, fontWeight:700, padding:"2px 6px", borderRadius:4, background:"hsl(38 92% 50% / 0.1)", color:"hsl(38 92% 50%)", flexShrink:0 }}>—</span>
                      }
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ════ МАНБАҲО ════ */}
        {mod === "sources" && (
          <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
              <div>
                <h1 style={{ fontSize:16, fontWeight:800, color:"hsl(var(--foreground))" }}>Манбаҳои дониш</h1>
                <p style={{ fontSize:11.5, color:"hsl(var(--muted-foreground))", marginTop:2 }}>Тамоми ҳуҷҷатҳо ва захираҳои AI Knowledge Base</p>
              </div>
              <div style={{ flex:1 }} />
              <div style={{ position:"relative", width:200 }}>
                <Search style={{ position:"absolute", left:10, top:"50%", transform:"translateY(-50%)", width:13, height:13, color:"hsl(var(--muted-foreground))" }} />
                <input value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="Ҷустуҷӯ..."
                  style={{ width:"100%", height:34, paddingLeft:30, paddingRight:10, borderRadius:9, border:"1.5px solid hsl(var(--border))", background:"hsl(var(--muted)/0.3)", fontSize:12.5, color:"hsl(var(--foreground))", outline:"none" }} />
              </div>
              <select value={srcFilter} onChange={e => setSrcFilter(e.target.value)}
                style={{ height:34, padding:"0 10px", borderRadius:9, border:"1.5px solid hsl(var(--border))", background:"hsl(var(--card))", color:"hsl(var(--foreground))", fontSize:12.5, outline:"none", cursor:"pointer" }}>
                <option value="all">Ҳама</option>
                <option value="__indexed__">AI Индексланган</option>
                <option value="__pending__">Дар навбат</option>
                {cats.map(c => <option key={c.id} value={c.id}>{c.name_tg}</option>)}
              </select>
              {isLib && (
                <button onClick={() => { resetForm(); setBookDialog(true); }}
                  style={{ display:"flex", alignItems:"center", gap:5, padding:"7px 13px", borderRadius:9, background:"hsl(217 91% 60%)", color:"#fff", border:"none", cursor:"pointer", fontSize:12, fontWeight:700, flexShrink:0 }}>
                  <Plus style={{ width:12, height:12 }} /> Илова
                </button>
              )}
            </div>

            <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:8 }}>
              {[
                { label:"Ҷамъи манбаҳо",  value:total,   col:"hsl(217 91% 60%)" },
                { label:"AI Индексланган", value:indexed, col:"hsl(160 84% 39%)" },
                { label:"Дар навбат",       value:pending, col:pending>0?"hsl(38 92% 50%)":"hsl(160 84% 39%)" },
              ].map(s => (
                <div key={s.label} style={{ padding:"10px 14px", borderRadius:10, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", display:"flex", gap:10, alignItems:"center" }}>
                  <div style={{ width:7, height:7, borderRadius:2, background:s.col }} />
                  <span style={{ fontSize:20, fontWeight:800, color:"hsl(var(--foreground))" }}>{s.value}</span>
                  <span style={{ fontSize:11, color:"hsl(var(--muted-foreground))", fontWeight:600 }}>{s.label}</span>
                </div>
              ))}
            </div>

            <div style={{ borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", overflow:"hidden" }}>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 100px 80px 90px 110px", padding:"8px 16px", borderBottom:"1px solid hsl(var(--border))", background:"hsl(var(--muted)/0.3)" }}>
                {["Манба","Категория","Забон","AI Статус","Амалҳо"].map(h => (
                  <span key={h} style={{ fontSize:9.5, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.08em", color:"hsl(var(--muted-foreground))" }}>{h}</span>
                ))}
              </div>
              {isLoading ? (
                <div style={{ padding:"16px" }}>{[1,2,3,4].map(i => <div key={i} style={{ height:46, borderRadius:8, background:"hsl(var(--muted))", marginBottom:6 }} className="animate-pulse" />)}</div>
              ) : filteredSrc.length===0 ? (
                <div style={{ padding:"36px", textAlign:"center" }}><p style={{ fontSize:13, color:"hsl(var(--muted-foreground))" }}>Манбае ёфт нашуд</p></div>
              ) : (
                filteredSrc.map((book, idx) => {
                  const ci  = cats.findIndex(c => c.id===book.category_id);
                  const col = CAT_COLORS[ci>=0 ? ci%CAT_COLORS.length : idx%CAT_COLORS.length];
                  return (
                    <div key={book.id} style={{ display:"grid", gridTemplateColumns:"1fr 100px 80px 90px 110px", padding:"10px 16px",
                      borderBottom:idx<filteredSrc.length-1?"1px solid hsl(var(--border)/0.5)":"none", alignItems:"center" }}>
                      <div style={{ display:"flex", alignItems:"center", gap:9, minWidth:0 }}>
                        <div style={{ width:4, height:28, borderRadius:2, flexShrink:0, background:col }} />
                        <div style={{ width:26, height:26, borderRadius:7, flexShrink:0, background:book.file_url?"hsl(160 84% 39% / 0.12)":a(col,"0.12"), display:"flex", alignItems:"center", justifyContent:"center" }}>
                          {book.file_url ? <Brain style={{ width:11, height:11, color:"hsl(160 84% 39%)" }} /> : <BookOpen style={{ width:11, height:11, color:col }} />}
                        </div>
                        <div style={{ minWidth:0 }}>
                          <p className="truncate" style={{ fontSize:13, fontWeight:700, color:"hsl(var(--foreground))" }}>{book.title}</p>
                          <p style={{ fontSize:10.5, color:"hsl(var(--muted-foreground))" }}>{book.author||"—"}</p>
                        </div>
                      </div>
                      <span style={{ fontSize:11, color:"hsl(var(--muted-foreground))" }}>{book.category?.name_tg||"—"}</span>
                      <span style={{ fontSize:10.5, fontWeight:600, padding:"2px 7px", borderRadius:5, background:"hsl(var(--muted)/0.4)", color:"hsl(var(--muted-foreground))", display:"inline-block" }}>{LANG_LABEL[book.language]||"—"}</span>
                      {book.file_url
                        ? <span style={{ fontSize:10.5, fontWeight:700, padding:"3px 8px", borderRadius:6, background:"hsl(160 84% 39% / 0.1)", color:"hsl(160 84% 39%)", display:"inline-block" }}>AI ✓</span>
                        : <span style={{ fontSize:10.5, fontWeight:700, padding:"3px 8px", borderRadius:6, background:"hsl(38 92% 50% / 0.1)", color:"hsl(38 92% 50%)", display:"inline-block" }}>Навбат</span>
                      }
                      <div style={{ display:"flex", gap:4 }}>
                        {isLib && (
                          <button onClick={() => openEdit(book)}
                            style={{ width:27, height:27, borderRadius:7, border:"1px solid hsl(var(--border))", background:"transparent", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center" }}>
                            <FileText style={{ width:11, height:11, color:"hsl(var(--muted-foreground))" }} />
                          </button>
                        )}
                        {isLib && (
                          <button onClick={() => deleteBook(book)}
                            style={{ width:27, height:27, borderRadius:7, border:"1px solid hsl(347 89% 61% / 0.3)", background:"hsl(347 89% 61% / 0.08)", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center" }}>
                            <Trash2 style={{ width:11, height:11, color:"hsl(347 89% 61%)" }} />
                          </button>
                        )}
                        {book.file_url && (
                          <a href={book.file_url} target="_blank" rel="noreferrer"
                            style={{ width:27, height:27, borderRadius:7, background:"hsl(217 91% 60%)", display:"flex", alignItems:"center", justifyContent:"center", textDecoration:"none" }}>
                            <ArrowUpRight style={{ width:11, height:11, color:"#fff" }} />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ════ RAG HEALTH ════ */}
        {mod === "rag" && (
          <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
            <div>
              <h1 style={{ fontSize:16, fontWeight:800, color:"hsl(var(--foreground))" }}>Саломатии RAG</h1>
              <p style={{ fontSize:11.5, color:"hsl(var(--muted-foreground))", marginTop:2 }}>Мониторинги Retrieval-Augmented Generation ва навбати индексация</p>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"auto 1fr", gap:12 }}>
              {/* Gauge */}
              <div style={{ borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", padding:"22px 26px", display:"flex", flexDirection:"column", alignItems:"center", minWidth:210 }}>
                <div style={{ position:"relative", width:120, height:120, marginBottom:16 }}>
                  <svg width="120" height="120" style={{ transform:"rotate(-90deg)" }}>
                    <circle cx="60" cy="60" r="50" fill="none" stroke="hsl(var(--muted)/0.4)" strokeWidth="10" />
                    <circle cx="60" cy="60" r="50" fill="none"
                      stroke={health>=70?"hsl(160 84% 39%)":health>=40?"hsl(38 92% 50%)":"hsl(347 89% 61%)"}
                      strokeWidth="10"
                      strokeDasharray={`${2*Math.PI*50}`}
                      strokeDashoffset={`${2*Math.PI*50*(1-health/100)}`}
                      strokeLinecap="round" />
                  </svg>
                  <div style={{ position:"absolute", inset:0, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center" }}>
                    <span style={{ fontSize:28, fontWeight:800, color:"hsl(var(--foreground))", lineHeight:1 }}>{health}%</span>
                    <span style={{ fontSize:10, fontWeight:600, color:"hsl(var(--muted-foreground))", marginTop:2 }}>RAG</span>
                  </div>
                </div>
                <p style={{ fontSize:14, fontWeight:700, color:"hsl(var(--foreground))", marginBottom:14 }}>
                  {health>=70?"Аъло":health>=40?"Қабул":"Заиф"}
                </p>
                {[
                  { label:"Индексланган", value:indexed, col:"hsl(160 84% 39%)" },
                  { label:"Дар навбат",   value:pending, col:"hsl(38 92% 50%)"  },
                  { label:"Ҷамъ",         value:total,   col:"hsl(217 91% 60%)" },
                ].map(s => (
                  <div key={s.label} style={{ display:"flex", justifyContent:"space-between", width:"100%", padding:"6px 10px", borderRadius:8, background:"hsl(var(--muted)/0.3)", marginBottom:4 }}>
                    <span style={{ fontSize:11.5, color:"hsl(var(--foreground))" }}>{s.label}</span>
                    <span style={{ fontSize:13, fontWeight:800, color:s.col }}>{s.value}</span>
                  </div>
                ))}
              </div>

              {/* Category coverage */}
              <div style={{ borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", overflow:"hidden" }}>
                <div style={{ padding:"10px 16px", borderBottom:"1px solid hsl(var(--border))", background:"hsl(var(--muted)/0.25)", display:"flex", alignItems:"center", gap:7 }}>
                  <BarChart3 style={{ width:13, height:13, color:"hsl(var(--muted-foreground))" }} />
                  <span style={{ fontSize:12.5, fontWeight:700, color:"hsl(var(--foreground))" }}>Фарогирии аз рӯи категория</span>
                </div>
                <div style={{ padding:"14px 16px", display:"flex", flexDirection:"column", gap:12 }}>
                  {cats.length===0
                    ? <p style={{ fontSize:12, color:"hsl(var(--muted-foreground))", textAlign:"center" }}>Категория мавҷуд нест</p>
                    : cats.map((cat, idx) => {
                        const cnt = bks.filter(b => b.category_id===cat.id).length;
                        const ai  = bks.filter(b => b.category_id===cat.id && b.file_url).length;
                        const col = CAT_COLORS[idx%CAT_COLORS.length];
                        const pct = Math.round(ai/Math.max(cnt,1)*100);
                        return (
                          <div key={cat.id}>
                            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:5 }}>
                              <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                                <div style={{ width:6, height:6, borderRadius:2, background:col }} />
                                <span style={{ fontSize:12.5, fontWeight:600, color:"hsl(var(--foreground))" }}>{cat.name_tg}</span>
                              </div>
                              <span style={{ fontSize:11, color:"hsl(var(--muted-foreground))" }}>{ai}/{cnt} · {pct}%</span>
                            </div>
                            <div style={{ height:6, borderRadius:3, background:"hsl(var(--muted)/0.5)" }}>
                              <div style={{ height:"100%", borderRadius:3, background:col, width:`${pct}%`, minWidth:pct>0?6:0 }} />
                            </div>
                          </div>
                        );
                      })
                  }
                </div>
              </div>
            </div>

            {/* Re-index queue */}
            <div style={{ borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", overflow:"hidden" }}>
              <div style={{ padding:"10px 16px", borderBottom:"1px solid hsl(var(--border))", background:"hsl(38 92% 50% / 0.06)", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
                <div style={{ display:"flex", alignItems:"center", gap:7 }}>
                  <RefreshCw style={{ width:13, height:13, color:"hsl(38 92% 50%)" }} />
                  <span style={{ fontSize:12.5, fontWeight:700, color:"hsl(var(--foreground))" }}>Навбати индексация</span>
                  {pending>0 && <span style={{ fontSize:10, fontWeight:700, padding:"2px 7px", borderRadius:5, background:"hsl(38 92% 50% / 0.15)", color:"hsl(38 92% 50%)" }}>{pending} ҳуҷҷат</span>}
                </div>
                {pending===0 && <span style={{ fontSize:11, color:"hsl(160 84% 39%)", fontWeight:700 }}>✓ Ҳамаи ҳуҷҷатҳо омода</span>}
              </div>
              {pending===0 ? (
                <div style={{ padding:"28px", textAlign:"center" }}>
                  <CheckCircle style={{ width:28, height:28, color:"hsl(160 84% 39%)", margin:"0 auto 8px" }} />
                  <p style={{ fontSize:13, color:"hsl(var(--muted-foreground))" }}>Навбат холӣ — ҳамаи ҳуҷҷатҳо дар AI Base</p>
                </div>
              ) : (
                bks.filter(b => !b.file_url).map((book, idx, arr) => (
                  <div key={book.id} style={{ display:"flex", alignItems:"center", gap:11, padding:"10px 16px", borderBottom:idx<arr.length-1?"1px solid hsl(var(--border)/0.5)":"none" }}>
                    <div style={{ width:26, height:26, borderRadius:7, background:"hsl(38 92% 50% / 0.1)", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                      <Clock style={{ width:12, height:12, color:"hsl(38 92% 50%)" }} />
                    </div>
                    <div style={{ flex:1, minWidth:0 }}>
                      <p className="truncate" style={{ fontSize:13, fontWeight:600, color:"hsl(var(--foreground))" }}>{book.title}</p>
                      <p style={{ fontSize:10.5, color:"hsl(var(--muted-foreground))" }}>PDF файл мавҷуд нест</p>
                    </div>
                    {isLib && (
                      <button onClick={() => openEdit(book)}
                        style={{ padding:"5px 11px", borderRadius:7, border:"1px solid hsl(217 91% 60% / 0.4)", background:"hsl(217 91% 60% / 0.08)", cursor:"pointer", fontSize:11, fontWeight:700, color:"hsl(217 91% 60%)", flexShrink:0 }}>
                        PDF илова
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ════ SEMANTIC SEARCH ════ */}
        {mod === "search" && (
          <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
            <div>
              <h1 style={{ fontSize:16, fontWeight:800, color:"hsl(var(--foreground))" }}>Санҷиши ҷустуҷӯи семантикӣ</h1>
              <p style={{ fontSize:11.5, color:"hsl(var(--muted-foreground))", marginTop:2 }}>Санҷед ки AI чӣ гуна аз пойгоҳи дониш ҷавоб меёбад ва Citation тайёр мекунад</p>
            </div>
            <div style={{ borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", padding:"20px" }}>
              <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:12 }}>
                <Brain style={{ width:14, height:14, color:"hsl(258 90% 66%)" }} />
                <span style={{ fontSize:13, fontWeight:700, color:"hsl(var(--foreground))" }}>AI Knowledge Base Query</span>
                <span style={{ marginLeft:"auto", fontSize:10.5, fontWeight:700, padding:"3px 8px", borderRadius:6, background:"hsl(160 84% 39% / 0.1)", color:"hsl(160 84% 39%)" }}>
                  {indexed} манба дастрас
                </span>
              </div>
              <div style={{ position:"relative" }}>
                <Sparkles style={{ position:"absolute", left:14, top:"50%", transform:"translateY(-50%)", width:15, height:15, color:"hsl(258 90% 66%)" }} />
                <input value={testQ} onChange={e => setTestQ(e.target.value)}
                  placeholder="Савол диҳед ё мавзӯъ ворид кунед..."
                  style={{ width:"100%", height:50, paddingLeft:42, paddingRight:testQ?42:16, borderRadius:12,
                    border:`2px solid ${testQ?"hsl(258 90% 66% / 0.4)":"hsl(var(--border))"}`,
                    background:testQ?"hsl(258 90% 66% / 0.04)":"hsl(var(--muted)/0.3)",
                    fontSize:14, fontWeight:500, color:"hsl(var(--foreground))", outline:"none" }} />
                {testQ && (
                  <button onClick={() => setTestQ("")}
                    style={{ position:"absolute", right:14, top:"50%", transform:"translateY(-50%)", border:"none", background:"none", cursor:"pointer" }}>
                    <X style={{ width:14, height:14, color:"hsl(var(--muted-foreground))" }} />
                  </button>
                )}
              </div>
              {!testQ && (
                <div style={{ display:"flex", gap:6, marginTop:10, flexWrap:"wrap", alignItems:"center" }}>
                  <span style={{ fontSize:10.5, color:"hsl(var(--muted-foreground))", fontWeight:600 }}>Намуна:</span>
                  {["физика","математика","кимё","алгебра","биология"].map(s => (
                    <button key={s} onClick={() => setTestQ(s)}
                      style={{ padding:"3px 10px", borderRadius:6, border:"1px solid hsl(var(--border))", background:"hsl(var(--muted)/0.4)", cursor:"pointer", fontSize:11, fontWeight:600, color:"hsl(var(--foreground))" }}>
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {testQ && (
              <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                <p style={{ fontSize:12, fontWeight:600, color:"hsl(var(--muted-foreground))" }}>
                  {testResults.length} манбаи мувофиқ{indexed===0?" (PDF мавҷуд нест)":""}
                </p>
                {testResults.length===0 ? (
                  <div style={{ padding:"36px", textAlign:"center", borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))" }}>
                    <Brain style={{ width:28, height:28, color:"hsl(var(--border))", margin:"0 auto 8px" }} />
                    <p style={{ fontSize:13, color:"hsl(var(--muted-foreground))" }}>
                      {indexed===0?"Индексланган манба мавҷуд нест. PDF илова кунед.":"Мавзӯъ ёфт нашуд"}
                    </p>
                  </div>
                ) : (
                  testResults.map((book, idx) => {
                    const ci  = cats.findIndex(c => c.id===book.category_id);
                    const col = CAT_COLORS[ci>=0 ? ci%CAT_COLORS.length : idx%CAT_COLORS.length];
                    return (
                      <div key={book.id} style={{ borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", overflow:"hidden" }}>
                        <div style={{ display:"flex", alignItems:"center", gap:12, padding:"13px 16px" }}>
                          <div style={{ width:4, height:38, borderRadius:2, background:col, flexShrink:0 }} />
                          <div style={{ flex:1, minWidth:0 }}>
                            <p className="truncate" style={{ fontSize:14, fontWeight:700, color:"hsl(var(--foreground))" }}>{book.title}</p>
                            <p style={{ fontSize:11, color:"hsl(var(--muted-foreground))", marginTop:2 }}>{book.author||"—"} · {book.category?.name_tg||"Умумӣ"}</p>
                          </div>
                          <div style={{ flexShrink:0, textAlign:"right" }}>
                            <p style={{ fontSize:12, fontWeight:700, color:book.score>=60?"hsl(160 84% 39%)":"hsl(38 92% 50%)", marginBottom:4 }}>{book.score}%</p>
                            <div style={{ height:4, width:80, borderRadius:2, background:"hsl(var(--muted)/0.5)" }}>
                              <div style={{ height:"100%", borderRadius:2, width:`${book.score}%`, background:book.score>=60?"hsl(160 84% 39%)":"hsl(38 92% 50%)" }} />
                            </div>
                          </div>
                          {book.file_url && (
                            <a href={book.file_url} target="_blank" rel="noreferrer"
                              style={{ width:30, height:30, borderRadius:8, background:"hsl(217 91% 60%)", display:"flex", alignItems:"center", justifyContent:"center", textDecoration:"none", flexShrink:0 }}>
                              <ArrowUpRight style={{ width:12, height:12, color:"#fff" }} />
                            </a>
                          )}
                        </div>
                        <div style={{ padding:"7px 16px", borderTop:"1px solid hsl(var(--border)/0.5)", background:"hsl(258 90% 66% / 0.03)" }}>
                          <p style={{ fontSize:10.5, color:"hsl(var(--muted-foreground))", fontFamily:"monospace" }}>
                            «{book.title}»{book.author?` / ${book.author}`:""}{book.publish_year?` (${book.publish_year})`:""}{book.category?.name_tg?` [${book.category.name_tg}]`:""}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        )}

        {/* ════ PERMISSIONS ════ */}
        {mod === "permissions" && (
          <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
            <div>
              <h1 style={{ fontSize:16, fontWeight:800, color:"hsl(var(--foreground))" }}>Матритсаи иҷозатномаҳои AI</h1>
              <p style={{ fontSize:11.5, color:"hsl(var(--muted-foreground))", marginTop:2 }}>Дастрасӣ ба хидматҳои AI ба тафкики нақши корбар</p>
            </div>
            <div style={{ borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", overflowX:"auto" }}>
              <div style={{ display:"grid", gridTemplateColumns:`220px repeat(${ALL_ROLES.length},1fr)`, padding:"9px 0", borderBottom:"1px solid hsl(var(--border))", background:"hsl(var(--muted)/0.3)", minWidth:700 }}>
                <div style={{ padding:"0 16px" }}>
                  <span style={{ fontSize:9.5, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.08em", color:"hsl(var(--muted-foreground))" }}>AI Хидмат</span>
                </div>
                {ALL_ROLES.map(r => (
                  <div key={r} style={{ textAlign:"center" }}>
                    <span style={{ fontSize:9, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.04em", color:"hsl(var(--muted-foreground))" }}>{ROLE_SHORT[r]||r}</span>
                  </div>
                ))}
              </div>
              {AI_FEATURES.map((feat, fi) => {
                const FI = feat.icon;
                return (
                  <div key={feat.name} style={{ display:"grid", gridTemplateColumns:`220px repeat(${ALL_ROLES.length},1fr)`, padding:"11px 0",
                    borderBottom:fi<AI_FEATURES.length-1?"1px solid hsl(var(--border)/0.5)":"none", alignItems:"center", minWidth:700 }}>
                    <div style={{ padding:"0 16px", display:"flex", alignItems:"center", gap:8 }}>
                      <FI style={{ width:13, height:13, color:"hsl(258 90% 66%)", flexShrink:0 }} />
                      <span style={{ fontSize:12.5, fontWeight:600, color:"hsl(var(--foreground))" }}>{feat.name}</span>
                    </div>
                    {ALL_ROLES.map(r => {
                      const has = feat.roles.includes(r);
                      return (
                        <div key={r} style={{ display:"flex", justifyContent:"center" }}>
                          {has ? (
                            <div style={{ width:22, height:22, borderRadius:6, background:"hsl(160 84% 39% / 0.12)", border:"1px solid hsl(160 84% 39% / 0.3)", display:"flex", alignItems:"center", justifyContent:"center" }}>
                              <CheckCircle style={{ width:12, height:12, color:"hsl(160 84% 39%)" }} />
                            </div>
                          ) : (
                            <div style={{ width:22, height:22, borderRadius:6, background:"hsl(var(--muted)/0.3)", display:"flex", alignItems:"center", justifyContent:"center" }}>
                              <X style={{ width:10, height:10, color:"hsl(var(--border))" }} />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
            <div style={{ padding:"13px 15px", borderRadius:12, background:"hsl(258 90% 66% / 0.06)", border:"1px solid hsl(258 90% 66% / 0.2)", display:"flex", gap:10 }}>
              <Shield style={{ width:14, height:14, color:"hsl(258 90% 66%)", flexShrink:0, marginTop:2 }} />
              <p style={{ fontSize:12, color:"hsl(var(--muted-foreground))", lineHeight:1.65 }}>
                Иҷозатномаҳои AI тавассути системаи нақшҳои SMART UMS идора мешаванд. Супер маъмур ва китобдор ба тамоми хидматҳои AI дастрасии пурра доранд.
              </p>
            </div>
          </div>
        )}

        {/* ════ COLLECTIONS ════ */}
        {mod === "collections" && (
          <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
            <div>
              <h1 style={{ fontSize:16, fontWeight:800, color:"hsl(var(--foreground))" }}>Коллексияҳои дониш</h1>
              <p style={{ fontSize:11.5, color:"hsl(var(--muted-foreground))", marginTop:2 }}>Маҷмӯаҳои куратсияшудаи захираҳо ба тафкики мавзӯъ</p>
            </div>
            {cats.length===0 ? (
              <div style={{ padding:"56px", textAlign:"center", borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))" }}>
                <Hash style={{ width:32, height:32, color:"hsl(var(--border))", margin:"0 auto 10px" }} />
                <p style={{ fontSize:14, color:"hsl(var(--muted-foreground))" }}>Ҳанӯз категория илова нашудааст</p>
              </div>
            ) : (
              <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(220px,1fr))", gap:12 }}>
                {cats.map((cat, idx) => {
                  const col    = CAT_COLORS[idx%CAT_COLORS.length];
                  const catBks = bks.filter(b => b.category_id===cat.id);
                  const aiCnt  = catBks.filter(b => b.file_url).length;
                  const cov    = Math.round(aiCnt/Math.max(catBks.length,1)*100);
                  return (
                    <div key={cat.id} style={{ borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", overflow:"hidden" }}>
                      <div style={{ height:4, background:col }} />
                      <div style={{ padding:"15px" }}>
                        <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", marginBottom:12 }}>
                          <div style={{ width:36, height:36, borderRadius:10, background:a(col,"0.12"), display:"flex", alignItems:"center", justifyContent:"center" }}>
                            <Hash style={{ width:16, height:16, color:col }} />
                          </div>
                          <span style={{ fontSize:10, fontWeight:800, padding:"3px 8px", borderRadius:5,
                            background:cov>=70?"hsl(160 84% 39% / 0.1)":"hsl(38 92% 50% / 0.1)",
                            color:cov>=70?"hsl(160 84% 39%)":"hsl(38 92% 50%)" }}>
                            {cov}% AI
                          </span>
                        </div>
                        <h3 style={{ fontSize:14, fontWeight:800, color:"hsl(var(--foreground))", marginBottom:4 }}>{cat.name_tg}</h3>
                        <div style={{ display:"flex", gap:10, marginBottom:9 }}>
                          <span style={{ fontSize:11, color:"hsl(var(--muted-foreground))" }}>{catBks.length} китоб</span>
                          <span style={{ fontSize:11, color:"hsl(160 84% 39%)", fontWeight:600 }}>{aiCnt} AI</span>
                        </div>
                        <div style={{ height:4, borderRadius:2, background:"hsl(var(--muted)/0.5)", marginBottom:10 }}>
                          <div style={{ height:"100%", borderRadius:2, background:col, width:`${cov}%`, minWidth:cov>0?4:0 }} />
                        </div>
                        {catBks.length>0 && (
                          <div style={{ paddingTop:9, borderTop:"1px solid hsl(var(--border)/0.5)" }}>
                            {catBks.slice(0,2).map(b => (
                              <div key={b.id} style={{ display:"flex", alignItems:"center", gap:6, marginBottom:4 }}>
                                {b.file_url
                                  ? <Brain style={{ width:10, height:10, color:"hsl(160 84% 39%)", flexShrink:0 }} />
                                  : <BookOpen style={{ width:10, height:10, color:"hsl(var(--muted-foreground))", flexShrink:0 }} />}
                                <span className="truncate" style={{ fontSize:11, color:"hsl(var(--muted-foreground))" }}>{b.title}</span>
                              </div>
                            ))}
                            {catBks.length>2 && <p style={{ fontSize:10.5, color:"hsl(var(--muted-foreground))", fontStyle:"italic" }}>+{catBks.length-2} дигар</p>}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ════ ANALYTICS ════ */}
        {mod === "analytics" && (
          <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
            <div>
              <h1 style={{ fontSize:16, fontWeight:800, color:"hsl(var(--foreground))" }}>Аналитикаи Knowledge Base</h1>
              <p style={{ fontSize:11.5, color:"hsl(var(--muted-foreground))", marginTop:2 }}>Таҳлили ҳамаҷонибаи пойгоҳи дониши SMART UMS</p>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:10 }}>
              {[
                { label:"Ҷамъи манбаҳо",  value:total,                              col:"hsl(217 91% 60%)", sub:`${cats.length} категория`  },
                { label:"AI Индексланган", value:indexed,                            col:"hsl(160 84% 39%)", sub:`${health}% фарогирӣ`      },
                { label:"Тоҷикӣ",          value:bks.filter(b=>b.language==="tg").length, col:"hsl(258 90% 66%)", sub:"Забони асосӣ"        },
                { label:"Нашр шуда",       value:bks.filter(b=>b.is_published).length,    col:"hsl(38 92% 50%)",  sub:"Дастрас"             },
              ].map(s => (
                <div key={s.label} style={{ padding:"14px 16px", borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))" }}>
                  <div style={{ width:8, height:8, borderRadius:2, background:s.col, marginBottom:10 }} />
                  <p style={{ fontSize:32, fontWeight:800, color:"hsl(var(--foreground))", lineHeight:1 }}>{s.value}</p>
                  <p style={{ fontSize:12, fontWeight:700, color:"hsl(var(--foreground))", marginTop:5 }}>{s.label}</p>
                  <p style={{ fontSize:10.5, color:"hsl(var(--muted-foreground))", marginTop:2 }}>{s.sub}</p>
                </div>
              ))}
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
              {/* Category bars */}
              <div style={{ borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", overflow:"hidden" }}>
                <div style={{ padding:"10px 16px", borderBottom:"1px solid hsl(var(--border))", background:"hsl(var(--muted)/0.25)" }}>
                  <span style={{ fontSize:12.5, fontWeight:700, color:"hsl(var(--foreground))" }}>Тақсимот аз рӯи категория</span>
                </div>
                <div style={{ padding:"14px 16px", display:"flex", flexDirection:"column", gap:10 }}>
                  {cats.length===0
                    ? <p style={{ fontSize:12, color:"hsl(var(--muted-foreground))", textAlign:"center" }}>Категория мавҷуд нест</p>
                    : cats.map((cat, idx) => {
                        const cnt = bks.filter(b => b.category_id===cat.id).length;
                        const pct = Math.round(cnt/Math.max(total,1)*100);
                        const col = CAT_COLORS[idx%CAT_COLORS.length];
                        return (
                          <div key={cat.id}>
                            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
                              <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                                <div style={{ width:6, height:6, borderRadius:2, background:col }} />
                                <span style={{ fontSize:12, fontWeight:600, color:"hsl(var(--foreground))" }}>{cat.name_tg}</span>
                              </div>
                              <span style={{ fontSize:11, color:"hsl(var(--muted-foreground))" }}>{cnt} · {pct}%</span>
                            </div>
                            <div style={{ height:5, borderRadius:3, background:"hsl(var(--muted)/0.5)" }}>
                              <div style={{ height:"100%", borderRadius:3, background:col, width:`${pct}%`, minWidth:pct>0?5:0 }} />
                            </div>
                          </div>
                        );
                      })
                  }
                </div>
              </div>

              {/* Language + status */}
              <div style={{ borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", overflow:"hidden" }}>
                <div style={{ padding:"10px 16px", borderBottom:"1px solid hsl(var(--border))", background:"hsl(var(--muted)/0.25)" }}>
                  <span style={{ fontSize:12.5, fontWeight:700, color:"hsl(var(--foreground))" }}>Тавзеи забонӣ ва AI статус</span>
                </div>
                <div style={{ padding:"14px 16px", display:"flex", flexDirection:"column", gap:10 }}>
                  {[
                    { lang:"tg", label:"Тоҷикӣ",  col:"hsl(217 91% 60%)" },
                    { lang:"ru", label:"Русӣ",     col:"hsl(0 84% 55%)"   },
                    { lang:"en", label:"Англисӣ",  col:"hsl(160 84% 39%)" },
                  ].map(l => {
                    const cnt = bks.filter(b => b.language===l.lang).length;
                    const pct = Math.round(cnt/Math.max(total,1)*100);
                    return (
                      <div key={l.lang}>
                        <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
                          <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                            <div style={{ width:6, height:6, borderRadius:2, background:l.col }} />
                            <span style={{ fontSize:12, fontWeight:600, color:"hsl(var(--foreground))" }}>{l.label}</span>
                          </div>
                          <span style={{ fontSize:11, fontWeight:700, color:l.col }}>{cnt} · {pct}%</span>
                        </div>
                        <div style={{ height:5, borderRadius:3, background:"hsl(var(--muted)/0.5)" }}>
                          <div style={{ height:"100%", borderRadius:3, background:l.col, width:`${pct}%`, minWidth:pct>0?5:0 }} />
                        </div>
                      </div>
                    );
                  })}
                  <div style={{ display:"flex", gap:8, paddingTop:8, borderTop:"1px solid hsl(var(--border)/0.5)" }}>
                    {[
                      { label:"AI Ready", value:indexed, col:"hsl(160 84% 39%)" },
                      { label:"Навбат",   value:pending, col:"hsl(38 92% 50%)"  },
                      { label:"Ҷамъ",     value:total,   col:"hsl(217 91% 60%)" },
                    ].map(s => (
                      <div key={s.label} style={{ flex:1, padding:"10px 12px", borderRadius:9, background:a(s.col,"0.07"), border:`1px solid ${a(s.col,"0.2")}` }}>
                        <p style={{ fontSize:22, fontWeight:800, color:s.col }}>{s.value}</p>
                        <p style={{ fontSize:10, color:"hsl(var(--muted-foreground))", fontWeight:600, textTransform:"uppercase", letterSpacing:"0.05em", marginTop:2 }}>{s.label}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

      </div>{/* /content */}

      {/* ══ DIALOG ══ */}
      <Dialog open={bookDialog} onOpenChange={v => { setBookDialog(v); if (!v) resetForm(); }}>
        <DialogContent className="max-w-md p-0 overflow-hidden [&>button]:hidden"
          style={{ border:"1px solid hsl(var(--border))", borderRadius:14 }}>
          <div style={{ backgroundColor:"hsl(222 47% 11%)", padding:"15px 20px", display:"flex", alignItems:"center", gap:10 }}>
            <div style={{ padding:"6px", borderRadius:8, background:"hsl(217 91% 60% / 0.2)" }}>
              <CloudUpload style={{ width:15, height:15, color:"hsl(217 91% 80%)" }} />
            </div>
            <DialogTitle style={{ color:"#fff", fontSize:15, fontWeight:800, margin:0 }}>
              {editBook ? "Таҳрири захира" : "Ба пойгоҳи дониш илова кардан"}
            </DialogTitle>
          </div>
          <div style={{ padding:"18px 20px", display:"flex", flexDirection:"column", gap:13, background:"hsl(var(--card))" }}>
            <div>
              <Label style={{ fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.08em", color:"hsl(var(--muted-foreground))", display:"block", marginBottom:5 }}>Унвони китоб *</Label>
              <Input value={bookForm.title} onChange={e => setBookForm({...bookForm, title:e.target.value})} style={{ height:38, fontSize:13, fontWeight:600 }} />
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
              <div>
                <Label style={{ fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.08em", color:"hsl(var(--muted-foreground))", display:"block", marginBottom:5 }}>Муаллиф</Label>
                <Input value={bookForm.author} onChange={e => setBookForm({...bookForm, author:e.target.value})} style={{ height:38, fontSize:13 }} />
              </div>
              <div>
                <Label style={{ fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.08em", color:"hsl(var(--muted-foreground))", display:"block", marginBottom:5 }}>Соли нашр</Label>
                <Input type="number" value={bookForm.publish_year} onChange={e => setBookForm({...bookForm, publish_year:e.target.value})} style={{ height:38, fontSize:13 }} />
              </div>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
              <div>
                <Label style={{ fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.08em", color:"hsl(var(--muted-foreground))", display:"block", marginBottom:5 }}>Категория</Label>
                <Select value={bookForm.category_id} onValueChange={v => setBookForm({...bookForm, category_id:v})}>
                  <SelectTrigger style={{ height:38, fontSize:13 }}><SelectValue /></SelectTrigger>
                  <SelectContent>{cats.map(c => <SelectItem key={c.id} value={c.id}>{c.name_tg}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label style={{ fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.08em", color:"hsl(var(--muted-foreground))", display:"block", marginBottom:5 }}>Забон</Label>
                <Select value={bookForm.language} onValueChange={v => setBookForm({...bookForm, language:v})}>
                  <SelectTrigger style={{ height:38, fontSize:13 }}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tg">Тоҷикӣ</SelectItem>
                    <SelectItem value="ru">Русӣ</SelectItem>
                    <SelectItem value="en">Англисӣ</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label style={{ fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.08em", color:"hsl(var(--muted-foreground))", display:"block", marginBottom:5 }}>
                Файли PDF — AI индексхонӣ мекунад
              </Label>
              <div onClick={() => fileRef.current?.click()}
                style={{ border:`2px dashed ${bookFile?"hsl(160 84% 39%)":"hsl(var(--border))"}`, borderRadius:10, padding:"15px", cursor:"pointer",
                  display:"flex", flexDirection:"column", alignItems:"center", gap:5,
                  background:bookFile?"hsl(160 84% 39% / 0.05)":"hsl(var(--muted)/0.3)" }}>
                {bookFile ? (
                  <>
                    <div style={{ width:32, height:32, borderRadius:8, background:"hsl(160 84% 39%)", display:"flex", alignItems:"center", justifyContent:"center" }}>
                      <CheckCircle style={{ width:16, height:16, color:"#fff" }} />
                    </div>
                    <p style={{ fontSize:11, fontWeight:700, color:"hsl(160 84% 39%)", maxWidth:220, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{bookFile.name}</p>
                  </>
                ) : (
                  <>
                    <FileUp style={{ width:18, height:18, color:"hsl(var(--muted-foreground))" }} />
                    <p style={{ fontSize:11, fontWeight:600, color:"hsl(var(--muted-foreground))" }}>PDF файлро кашед ё интихоб кунед</p>
                  </>
                )}
                <input ref={fileRef} type="file" accept=".pdf" className="hidden" onChange={e => setBookFile(e.target.files?.[0]||null)} />
              </div>
            </div>
          </div>
          <div style={{ padding:"13px 20px", borderTop:"1px solid hsl(var(--border))", background:"hsl(var(--muted)/0.3)", display:"flex", gap:8 }}>
            <button onClick={() => { setBookDialog(false); resetForm(); }}
              style={{ flex:1, height:38, borderRadius:9, fontSize:13, fontWeight:700, cursor:"pointer", border:"1px solid hsl(var(--border))", background:"hsl(var(--background))", color:"hsl(var(--foreground))" }}>
              Бекор
            </button>
            <button onClick={handleSave} disabled={uploading}
              style={{ flex:2, height:38, borderRadius:9, fontSize:13, fontWeight:800, cursor:"pointer", border:"none", background:"hsl(217 91% 60%)", color:"#fff",
                display:"inline-flex", alignItems:"center", justifyContent:"center", gap:6, opacity:uploading?0.6:1 }}>
              {uploading ? <><Loader2 style={{ width:14, height:14 }} className="animate-spin" /> Боргузорӣ...</> : "Захира кардан"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
