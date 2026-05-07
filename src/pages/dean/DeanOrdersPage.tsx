import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { 
  ScrollText, 
  Megaphone, 
  Pin, 
  Calendar, 
  ShieldCheck, 
  Search,
  Filter,
  ArrowRight,
  Download,
  AlertCircle,
  Plus,
  Trash2,
  X,
  Send,
  Users2
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { motion, AnimatePresence } from "framer-motion";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { 
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";

interface Row {
  id: string;
  title: string;
  body: string;
  audience: string;
  publishedAt: string | null;
  isPinned: boolean;
  type: "order" | "announcement";
  authorId?: string;
}

export default function DeanOrdersPage() {
  const { roles, user } = useAuth();
  const deanRole = roles.find((r) => r.role === "dean" || r.role === "vice_dean");
  const facultyId = deanRole?.faculty_id;
  
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedRow, setSelectedRow] = useState<Row | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  // Form state
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    if (!facultyId) {
      setLoading(false);
      return;
    }
    
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("announcements")
        .select("id, title, body, audience, published_at, is_pinned, author_id")
        .or(`faculty_id.eq.${facultyId},faculty_id.is.null`)
        .is("deleted_at", null)
        .order("is_pinned", { ascending: false })
        .order("published_at", { ascending: false })
        .limit(100);

      if (error) throw error;

      setRows(
        ((data as any[]) ?? []).map((a) => ({
          id: a.id,
          title: a.title,
          body: a.body,
          audience: a.audience,
          publishedAt: a.published_at,
          isPinned: a.is_pinned,
          type: a.title.toLowerCase().includes("фармон") ? "order" : "announcement",
          authorId: a.author_id
        }))
      );
    } catch (e) {
      console.error("Error loading orders:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [facultyId]);

  const handleCreate = async () => {
    if (!title.trim() || !facultyId || !user?.id) return;
    
    setSubmitting(true);
    try {
      const { error } = await supabase.from("announcements").insert({
        title: title.trim(),
        body: body.trim() || title.trim(),
        faculty_id: facultyId,
        author_id: user.id,
        audience: "faculty",
        is_published: true,
        is_pinned: isPinned,
        published_at: new Date().toISOString(),
      });

      if (error) throw error;
      toast.success("Ҳуҷҷат бо муваффақият нашр шуд");
      setTitle("");
      setBody("");
      setIsPinned(false);
      setShowCreate(false);
      await load();
    } catch (e: any) {
      toast.error("Хатогӣ ҳангоми нашр: " + e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Оё мехоҳед ин ҳуҷҷат ба таври доимӣ нест карда шавад?")) return;
    
    try {
      const { error } = await supabase
        .from("announcements")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", id);

      if (error) throw error;
      toast.success("Ҳуҷҷат нест карда шуд");
      await load();
    } catch (e: any) {
      toast.error("Хатогӣ ҳангоми несткунӣ");
    }
  };

  const filteredRows = useMemo(() => {
    return rows.filter(r => 
      r.title.toLowerCase().includes(search.toLowerCase()) ||
      r.body.toLowerCase().includes(search.toLowerCase())
    );
  }, [rows, search]);

  const stats = useMemo(() => {
    const orders = rows.filter(r => r.type === "order").length;
    const pinned = rows.filter(r => r.isPinned).length;
    return { total: rows.length, orders, pinned };
  }, [rows]);

  return (
    <div className="space-y-8 animate-in fade-in duration-700 pb-10">
      
      {/* ── Header Section ────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="w-16 h-16 rounded-[24px] bg-gradient-to-br from-indigo-600 via-indigo-500 to-violet-600 text-white flex items-center justify-center shadow-xl shadow-indigo-200/50">
            <ScrollText className="h-8 w-8" />
          </div>
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Мудирияти фармонҳо</h1>
            <div className="flex items-center gap-2 mt-1.5">
              <SmartBadge variant="indigo" className="px-2.5 py-0.5 text-[10px] font-black uppercase tracking-widest">
                Document Center
              </SmartBadge>
              <span className="w-1 h-1 rounded-full bg-slate-300" />
              <span className="text-slate-500 text-sm font-bold tracking-tight">Назорат ва нашри ҳуҷҷатҳо</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button 
            onClick={() => setShowCreate(!showCreate)}
            className={cn(
              "h-14 px-8 rounded-2xl font-black text-xs uppercase tracking-[0.1em] gap-3 transition-all shadow-2xl",
              showCreate 
                ? "bg-rose-500 hover:bg-rose-600 text-white shadow-rose-200" 
                : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-200"
            )}
          >
            {showCreate ? <X className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
            {showCreate ? "Бекор кардан" : "Нашри нав"}
          </Button>
        </div>
      </div>

      {/* ── Create Form (Collapsible) ─────────────────────── */}
      <AnimatePresence>
        {showCreate && (
          <motion.div
            initial={{ height: 0, opacity: 0, y: -20 }}
            animate={{ height: "auto", opacity: 1, y: 0 }}
            exit={{ height: 0, opacity: 0, y: -20 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="p-1 bg-gradient-to-br from-indigo-500/20 to-violet-500/20 rounded-[44px] mb-8">
              <SmartCard 
                title="Нашри фармон ё эълони нав" 
                number="NEW" 
                tone="indigo"
                className="border-none shadow-none bg-white rounded-[40px] overflow-hidden"
              >
                <div className="p-8 space-y-8">
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className="lg:col-span-2 space-y-3">
                      <Label className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-500 ml-1">Сарлавҳаи ҳуҷҷат</Label>
                      <Input 
                        placeholder="Масалан: Фармон дар бораи таъини стипендия..."
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="h-16 bg-slate-50/50 border-slate-100 rounded-2xl font-bold text-slate-800 placeholder:text-slate-300 focus-visible:ring-indigo-500/20 text-lg px-6 transition-all"
                      />
                    </div>
                    <div className="space-y-3">
                      <Label className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-500 ml-1">Ҳолати ҳуҷҷат</Label>
                      <div className="flex items-center justify-between p-4 bg-slate-50/80 rounded-2xl border border-slate-100 h-16">
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "w-10 h-10 rounded-xl flex items-center justify-center transition-all shadow-sm", 
                            isPinned ? "bg-amber-500 text-white shadow-amber-200" : "bg-slate-200 text-slate-500"
                          )}>
                            <Pin className={cn("h-5 w-5", isPinned && "rotate-45")} />
                          </div>
                          <div>
                            <span className="text-[10px] font-black text-slate-400 uppercase block tracking-tighter">Навъи нашр</span>
                            <span className="text-xs font-black text-slate-700 uppercase tracking-tight">Эълони муҳим</span>
                          </div>
                        </div>
                        <Switch checked={isPinned} onCheckedChange={setIsPinned} />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <Label className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-500 ml-1">Матни пурраи фармон</Label>
                    <Textarea 
                      placeholder="Тафсилоти фармонро инҷо ворид кунед..."
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      rows={6}
                      className="bg-slate-50/50 border-slate-100 rounded-[32px] font-medium text-slate-700 placeholder:text-slate-300 focus-visible:ring-indigo-500/20 p-8 resize-none text-lg leading-relaxed transition-all"
                    />
                  </div>

                  <div className="flex justify-end gap-4 pt-4">
                     <Button 
                      variant="ghost"
                      onClick={() => setShowCreate(false)}
                      className="h-16 px-8 rounded-2xl font-black text-xs uppercase tracking-widest text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all"
                     >
                       Бекор кардан
                     </Button>
                     <Button 
                      disabled={submitting || !title.trim()}
                      onClick={handleCreate}
                      className="h-16 px-14 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-2xl shadow-indigo-200 gap-3 transition-all active:scale-95"
                     >
                       {submitting ? "Дар ҳоли нашр..." : "Нашр кардан"}
                       <Send className="h-5 w-5" />
                     </Button>
                  </div>
                </div>
              </SmartCard>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Stats Grid ───────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        <SmartStatCard label="Ҳамагӣ ҳуҷҷатҳо" value={stats.total} icon={ScrollText} tone="indigo" className="bg-white border-slate-200 shadow-xl shadow-slate-200/40 !text-slate-900" />
        <SmartStatCard label="Фармонҳои расмӣ" value={stats.orders} icon={ShieldCheck} tone="violet" className="bg-white border-slate-200 shadow-xl shadow-slate-200/40 !text-slate-900" />
        <SmartStatCard label="Муҳим (Pinned)" value={stats.pinned} icon={Pin} tone="amber" className="bg-white border-slate-200 shadow-xl shadow-slate-200/40 !text-slate-900" />
        <SmartStatCard label="Охирин (30 рӯз)" value={rows.filter(r => r.publishedAt && new Date(r.publishedAt) > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)).length} icon={Calendar} tone="emerald" className="bg-white border-slate-200 shadow-xl shadow-slate-200/40 !text-slate-900" />
      </div>

      {/* ── Search & Filters ──────────────────────────────── */}
      <div className="relative group">
        <div className="absolute inset-0 bg-indigo-500/5 blur-3xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
        <div className="relative bg-white border border-slate-200 p-4 rounded-[36px] shadow-sm flex flex-col md:flex-row items-center gap-5">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-5 top-1/2 -translate-y-1/2 h-6 w-6 text-slate-500" />
            <Input 
              placeholder="Ҷустуҷӯи фармон ё эълон бо калимаҳои калидӣ..."
              className="h-16 pl-14 bg-slate-50 border-slate-100 rounded-[24px] font-bold text-slate-900 placeholder:text-slate-500 focus-visible:ring-2 focus-visible:ring-indigo-500/10 transition-all text-base"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-4 px-4 h-16 bg-slate-50 rounded-2xl border border-slate-100">
             <div className="flex -space-x-3">
                {[1,2,3,4].map(i => (
                  <div key={i} className="w-10 h-10 rounded-full border-2 border-white bg-indigo-500/10 flex items-center justify-center overflow-hidden shadow-sm">
                    <Users2 className="h-4 w-4 text-indigo-600" />
                  </div>
                ))}
             </div>
             <div className="flex flex-col">
               <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] leading-none mb-1">Назоратчиён</span>
               <span className="text-xs font-black text-slate-800">Мудирияти факултет</span>
             </div>
          </div>
        </div>
      </div>

      {/* ── Main Content ─────────────────────────────────── */}
      <style>{`
        .dean-orders-table thead th span {
          color: #1e293b !important; /* slate-800 */
          font-weight: 900 !important;
          text-transform: uppercase !important;
          letter-spacing: 0.1em !important;
          font-size: 11px !important;
        }
      `}</style>
      <SmartCard 
        title="Рӯйхати фармонҳо ва эълонҳо" 
        number="01" 
        flush
        className="border border-slate-200 shadow-2xl shadow-slate-200/50 rounded-[44px] overflow-hidden bg-white dean-orders-table"
      >
        {loading ? (
          <div className="p-10 space-y-6">
             {Array.from({ length: 5 }).map((_, i) => (
               <Skeleton key={i} className="h-20 w-full rounded-2xl" />
             ))}
          </div>
        ) : (
          <SmartTable
            rows={filteredRows}
            rowKey={(r) => r.id}
            emptyMessage="Ҳуҷҷат ёфт нашуд"
            columns={[
              { 
                key: "title", 
                header: "Ҳуҷҷат ва тафсилот", 
                render: (r) => (
                  <div className="flex items-center gap-5 py-3 cursor-pointer group" onClick={() => setSelectedRow(r)}>
                    <div className={cn(
                      "w-14 h-14 rounded-[20px] flex items-center justify-center shrink-0 transition-all duration-500 shadow-sm relative",
                      r.type === "order" ? "bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white" : "bg-amber-50 text-amber-600 group-hover:bg-amber-500 group-hover:text-white",
                      r.isPinned && "ring-2 ring-amber-200 ring-offset-2"
                    )}>
                      {r.type === "order" ? <ScrollText className="h-7 w-7" /> : <Megaphone className="h-7 w-7" />}
                      {r.isPinned && (
                        <div className="absolute -top-1.5 -right-1.5 w-6 h-6 bg-amber-500 rounded-full border-2 border-white flex items-center justify-center shadow-sm">
                           <Pin className="h-3 w-3 text-white rotate-45 fill-white" />
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col min-w-[240px]">
                      <div className="flex items-center gap-3">
                        <span className="font-black text-slate-900 text-base tracking-tight leading-tight group-hover:text-indigo-600 transition-colors uppercase">{r.title}</span>
                        {r.isPinned && (
                          <span className="bg-amber-500 text-white text-[9px] font-black px-2 py-0.5 rounded-lg uppercase tracking-widest shadow-sm shadow-amber-200">Муҳим</span>
                        )}
                      </div>
                      <span className="text-sm text-slate-600 font-medium mt-1.5 line-clamp-1 max-w-xl leading-relaxed">{r.body}</span>
                    </div>
                  </div>
                ) 
              },
              { 
                key: "aud", 
                header: "Аудитория", 
                width: "180px",
                render: (r) => (
                  <div className="flex flex-col gap-1.5">
                    <SmartBadge variant={r.audience === "faculty" ? "indigo" : "neutral"} className="text-[10px] font-black uppercase tracking-widest py-1.5 px-4 w-fit shadow-sm !text-slate-800">
                      {r.audience === "faculty" ? "ФАКУЛТЕТ" : r.audience}
                    </SmartBadge>
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-tighter ml-1">Дастрасии умумӣ</span>
                  </div>
                ) 
              },
              {
                key: "date",
                header: "Санаи нашр",
                width: "160px",
                render: (r) => (
                  <div className="flex flex-col">
                    <div className="flex items-center gap-2 text-slate-900">
                      <Calendar className="h-4 w-4 text-indigo-600" />
                      <span className="text-sm font-black tabular-nums tracking-tight">{r.publishedAt ? new Date(r.publishedAt).toLocaleDateString("tg-TJ") : "—"}</span>
                    </div>
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest mt-1 ml-6">Санаи сабт</span>
                  </div>
                ),
              },
              {
                key: "actions",
                header: "",
                width: "120px",
                render: (r) => (
                  <div className="flex justify-end gap-2">
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      onClick={() => setSelectedRow(r)}
                      className="h-11 w-11 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-2xl transition-all border border-slate-100 hover:border-indigo-200 shadow-sm"
                    >
                      <ArrowRight className="h-6 w-6" />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      onClick={(e) => handleDelete(r.id, e)}
                      className="h-11 w-11 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-2xl transition-all border border-slate-100 hover:border-rose-200 shadow-sm"
                    >
                      <Trash2 className="h-5 w-5" />
                    </Button>
                  </div>
                )
              }
            ]}
          />
        )}
      </SmartCard>

      {/* ── Order Details Dialog ─────────────────────────── */}
      <Dialog open={!!selectedRow} onOpenChange={(open) => !open && setSelectedRow(null)}>
        <DialogContent className="max-w-2xl rounded-[32px] border-none shadow-2xl p-0 overflow-hidden">
          {selectedRow && (
            <div className="flex flex-col">
              <div className={cn(
                "p-8 text-white relative overflow-hidden",
                selectedRow.type === "order" ? "bg-indigo-600" : "bg-amber-500"
              )}>
                <div className="absolute top-0 right-0 w-48 h-48 bg-white/10 rounded-full -mr-10 -mt-10 blur-3xl" />
                <div className="relative z-10">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center">
                      {selectedRow.type === "order" ? <ScrollText className="h-5 w-5" /> : <Megaphone className="h-5 w-5" />}
                    </div>
                    <SmartBadge variant="secondary" className="bg-white/20 text-white border-none text-[10px] font-black uppercase tracking-widest">
                      {selectedRow.type === "order" ? "Фармони расмӣ" : "Эълони факултет"}
                    </SmartBadge>
                  </div>
                  <h2 className="text-2xl font-black tracking-tight leading-tight">{selectedRow.title}</h2>
                  <div className="flex items-center gap-4 mt-6 text-white/70 text-xs font-bold uppercase tracking-widest">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" />
                      {selectedRow.publishedAt ? new Date(selectedRow.publishedAt).toLocaleDateString("tg-TJ") : "—"}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {selectedRow.audience === "faculty" ? "Ҳамаи факултет" : selectedRow.audience}
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="p-8 bg-white max-h-[60vh] overflow-y-auto">
                <div className="prose prose-slate max-w-none">
                  <p className="text-slate-600 font-medium leading-relaxed whitespace-pre-wrap text-lg">
                    {selectedRow.body}
                  </p>
                </div>
                
                <div className="mt-10 pt-6 border-t border-slate-50 flex items-center justify-between">
                   <div className="flex items-center gap-3">
                     <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                       <ScrollText className="h-5 w-5" />
                     </div>
                     <div className="flex flex-col">
                       <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Мақоми нашркунанда</span>
                       <span className="text-sm font-bold text-slate-700 uppercase">Деканати факултет</span>
                     </div>
                   </div>
                   <Button variant="outline" className="rounded-xl border-slate-200 font-black text-xs uppercase tracking-widest gap-2" onClick={() => window.print()}>
                     <Download className="h-4 w-4" />
                     Чоп кардан
                   </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Footer info ──────────────────────────────────── */}
      <div className="flex items-center gap-3 p-6 bg-slate-50 rounded-[32px] border border-slate-100/50">
        <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-slate-400 shadow-sm">
          <AlertCircle className="h-5 w-5" />
        </div>
        <p className="text-xs font-bold text-slate-500 leading-relaxed max-w-2xl">
          Ҳамаи фармонҳо ва эълонҳо дар ин бахш расмӣ ҳисобида мешаванд. Дар ҳолати пайдо шудани хатогӣ ё номувофиқатӣ, лутфан ба шуъбаи кадрҳо ё котиботи факултет муроҷиат намоед.
        </p>
      </div>
    </div>
  );
}
