/**
 * RectorAnnouncementsPage — Smart Rector Communication Center
 * (/rector/announcements).
 *
 * Маркази фармондиҳии тамоми иртиботи донишгоҳ: эълонҳо, ахбор,
 * чорабиниҳо, паёмҳои фаврӣ ва эълонҳои системавӣ аз ҳамаи сохторҳо
 * (Раёсат, деканатҳо, кафедраҳо, шуъбаҳо, система) дар як ҷо. Ректор
 * метавонад бо ду роҳ (AI ё дастӣ бо баррасии AI) пайғом эҷод, ба
 * якчанд ҳадаф ҳамзамон равона, барномарезӣ, замима илова ва
 * read/reach/acknowledgement-и воқеиро пайгирӣ кунад.
 */
import { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import {
  Megaphone, Plus, Search, Printer, Download, Pin, PinOff, Trash2,
  X, CalendarDays, MapPin, Clock, Archive, ArchiveRestore,
  Inbox, History, Eye, ShieldCheck, CheckCheck, Paperclip,
} from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { confirmDialog } from "@/lib/confirmDialog";
import { supabase } from "@/integrations/supabase/client";
import {
  useCommunicationCenterData, STRUCTURE_LABEL, STRUCTURE_COLOR, ROLE_LABEL,
  CATEGORY_LABEL, CATEGORY_COLOR, PRIORITY_LABEL, PRIORITY_COLOR, getErrorMessage,
  type StructureKey, type FeedItem, type EventRow,
} from "./communications/useCommunicationCenterData";
import { ComposeWizard } from "./communications/ComposeWizard";

const PRIMARY = "hsl(243 75% 59%)";
const EVENT_TYPE_LABEL: Record<string, string> = { meeting: "Ҷаласа", holiday: "Рухсатӣ", event: "Чорабинӣ", seminar: "Семинар", reminder: "Ёдоварӣ" };

function fmtDateTime(iso: string) { return new Date(iso).toLocaleString("tg-TJ", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); }
function fmtDate(iso: string) { return new Date(iso).toLocaleDateString("tg-TJ", { day: "2-digit", month: "short", year: "numeric" }); }

const AUDIT_ACTION_LABEL: Record<string, string> = { publish: "Нашр шуд", schedule: "Барномарезӣ шуд", update: "Навсозӣ шуд", archive: "Бойгонӣ шуд", restore: "Аз бойгонӣ баргардонда шуд", delete: "Ҳазф шуд", create: "Эҷод шуд" };

type TabKey = "feed" | "scheduled" | "archive" | "history";

export default function RectorAnnouncementsPage() {
  const d = useCommunicationCenterData();
  const [tab, setTab] = useState<TabKey>("feed");
  const [search, setSearch] = useState("");
  const [structureFilter, setStructureFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [composeOpen, setComposeOpen] = useState(false);
  const [viewTarget, setViewTarget] = useState<FeedItem | null>(null);
  const [eventDialogOpen, setEventDialogOpen] = useState(false);
  const [eventForm, setEventForm] = useState({ title: "", description: "", type: "event", start_at: "", end_at: "", location: "", faculty_id: "" });
  const [eventBusy, setEventBusy] = useState(false);
  const [attachmentUrl, setAttachmentUrl] = useState<string | null>(null);

  const baseFeed = useMemo(() => {
    if (tab === "scheduled") return d.feed.filter(f => f.isScheduled);
    if (tab === "archive") return d.feed.filter(f => f.isArchived);
    return d.feed.filter(f => !f.isArchived && !f.isScheduled);
  }, [d.feed, tab]);

  const filtered = useMemo(() => baseFeed.filter(f => {
    const q = search.trim().toLowerCase();
    const matchesSearch = !q || f.title.toLowerCase().includes(q) || f.body.toLowerCase().includes(q) || f.authorName.toLowerCase().includes(q);
    const matchesStructure = structureFilter === "all" || f.structure === structureFilter;
    const matchesCategory = categoryFilter === "all" || f.category === categoryFilter;
    return matchesSearch && matchesStructure && matchesCategory;
  }), [baseFeed, search, structureFilter, categoryFilter]);

  const kpi = useMemo(() => {
    const live = d.feed.filter(f => !f.isArchived && !f.isScheduled);
    const annOnly = live.filter(f => f.kind === "announcement");
    const totalReads = annOnly.reduce((s, f) => s + f.readCount, 0);
    const totalRecipientsPublished = annOnly.length; // proxy for reach coverage display
    return {
      active: annOnly.filter(f => !f.isExpired).length,
      urgent: annOnly.filter(f => f.priority === "urgent").length,
      scheduled: d.feed.filter(f => f.isScheduled).length,
      upcomingEvents: d.feed.filter(f => f.kind === "event" && f.isUpcoming).length,
      avgReadRate: totalRecipientsPublished > 0 ? Math.round((totalReads / totalRecipientsPublished) * 10) / 10 : 0,
    };
  }, [d.feed]);

  const structureBreakdown = useMemo(() => {
    const keys = Object.keys(STRUCTURE_LABEL) as StructureKey[];
    return keys.map(k => ({ key: k, label: STRUCTURE_LABEL[k], count: d.structureCounts.get(k) ?? 0, color: STRUCTURE_COLOR[k] })).filter(s => s.count > 0).sort((a, b) => b.count - a.count);
  }, [d.structureCounts]);

  const openView = async (item: FeedItem) => {
    setViewTarget(item);
    setAttachmentUrl(null);
    if (item.kind === "announcement") {
      const raw = item.raw as { attachment_url: string | null };
      if (raw.attachment_url) {
        const { data: signed } = await supabase.storage.from("announcement-attachments").createSignedUrl(raw.attachment_url, 3600);
        if (signed?.signedUrl) setAttachmentUrl(signed.signedUrl);
      }
    }
  };

  const togglePin = (item: FeedItem) => {
    if (item.kind !== "announcement") return;
    d.updateAnnouncement.mutate({ ids: item.memberIds, payload: { is_pinned: !item.isPinned } }, { onSuccess: () => toast.success(item.isPinned ? "Аз боло бардошта шуд" : "Дар боло сабт шуд") });
  };
  const handleArchive = (item: FeedItem) => {
    if (item.kind !== "announcement") return;
    d.archiveAnnouncement.mutate(item.memberIds, { onSuccess: () => toast.success("Ба бойгонӣ гузаронда шуд") });
  };
  const handleRestore = (item: FeedItem) => {
    if (item.kind !== "announcement") return;
    d.restoreAnnouncement.mutate(item.memberIds, { onSuccess: () => toast.success("Аз бойгонӣ баргардонда шуд") });
  };
  const handleDelete = async (item: FeedItem) => {
    const ok = await confirmDialog({ title: "Ҳазф кардан", description: `«${item.title}» пурра нест карда мешавад.`, confirmText: "Ҳазф", cancelText: "Бекор" });
    if (!ok) return;
    if (item.kind === "announcement") d.deleteAnnouncement.mutate(item.memberIds, { onSuccess: () => toast.success("Ҳазф шуд"), onError: () => toast.error("Хатогӣ ҳангоми ҳазф") });
    else d.deleteEvent.mutate(item.id, { onSuccess: () => toast.success("Ҳазф шуд"), onError: () => toast.error("Хатогӣ ҳангоми ҳазф") });
  };

  const openCreateEvent = () => { setEventForm({ title: "", description: "", type: "event", start_at: "", end_at: "", location: "", faculty_id: "" }); setEventDialogOpen(true); };
  const handleSaveEvent = async () => {
    if (!eventForm.title.trim() || !eventForm.start_at || !eventForm.end_at) { toast.error("Унвон ва вақти чорабинӣ ҳатмианд"); return; }
    setEventBusy(true);
    try {
      await d.createEvent.mutateAsync({
        title: eventForm.title, description: eventForm.description || null, type: eventForm.type,
        start_at: new Date(eventForm.start_at).toISOString(), end_at: new Date(eventForm.end_at).toISOString(),
        all_day: false, location: eventForm.location || null, faculty_id: eventForm.faculty_id || null, group_id: null,
      });
      toast.success("Чорабинӣ аз номи шумо илова шуд");
      setEventDialogOpen(false);
    } catch (e) { toast.error(getErrorMessage(e), { description: "Маълумоти дохилкардаи шумо нигоҳ дошта шуд." }); }
    finally { setEventBusy(false); }
  };

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(filtered.map(f => ({
      "Намуд": f.kind === "announcement" ? (CATEGORY_LABEL[f.category ?? "announcement"]) : "Чорабинӣ", "Унвон": f.title, "Муаллиф": f.authorName,
      "Сохтор": STRUCTURE_LABEL[f.structure], "Сана": fmtDateTime(f.createdAt), "Ҳадафҳо": f.audienceChips.join(", "),
      "Хонда шуд": f.readCount, "Тасдиқ шуд": f.ackCount, "Ҳолат": f.isArchived ? "Бойгонӣ" : f.isExpired ? "Гузашт" : f.isPinned ? "Сабтшуда" : "Фаъол",
    }))), "Иртибот");
    XLSX.writeFile(wb, `communication-center-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const TABS: { key: TabKey; label: string; icon: React.ElementType; count: number }[] = [
    { key: "feed", label: "Ҳамаи паёмҳо", icon: Inbox, count: d.feed.filter(f => !f.isArchived && !f.isScheduled).length },
    { key: "scheduled", label: "Нақшавӣ", icon: Clock, count: kpi.scheduled },
    { key: "archive", label: "Бойгонӣ", icon: Archive, count: d.feed.filter(f => f.isArchived).length },
    { key: "history", label: "Таърих", icon: History, count: d.auditHistory.length },
  ];

  return (
    <div className="p-6 max-w-[1400px] mx-auto space-y-5 animate-in fade-in duration-500 pb-16">
      {/* ── Сарлавҳа ── */}
      <div className="no-print flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest mb-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Ректор · Иртибот</p>
          <h1 className="text-[22px] font-bold tracking-tight flex items-center gap-2.5" style={{ color: "hsl(var(--foreground))" }}>
            <Megaphone className="h-5 w-5" style={{ color: PRIMARY }} />Маркази фармондиҳии иртибот
          </h1>
          <p className="text-[12.5px] mt-1 max-w-2xl" style={{ color: "hsl(var(--muted-foreground))" }}>
            Ҳамаи эълонҳо, ахбор, чорабиниҳо ва паёмҳои фаврӣ аз тамоми сохторҳо — Раёсат, деканатҳо, кафедраҳо, шуъбаҳо ва система.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => window.print()} className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-[12px] font-semibold" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}><Printer className="h-3.5 w-3.5" />Чоп</button>
          <button onClick={handleExportExcel} className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-[12px] font-semibold" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}><Download className="h-3.5 w-3.5" />Excel</button>
          <button onClick={openCreateEvent} className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-[12px] font-semibold" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}><CalendarDays className="h-3.5 w-3.5" />Чорабинӣ</button>
          <button onClick={() => setComposeOpen(true)} className="flex items-center gap-1.5 h-9 px-4 rounded-xl text-[12px] font-bold" style={{ background: PRIMARY, color: "white" }}><Plus className="h-3.5 w-3.5" />Паёми нав</button>
        </div>
      </div>

      {d.isLoading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      ) : (
        <>
          {/* ── KPI ── */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {[
              { label: "Эълонҳои фаъол", value: kpi.active, icon: Megaphone, color: "hsl(160 84% 30%)", bg: "hsl(160 84% 39% / 0.1)" },
              { label: "Паёмҳои фаврӣ", value: kpi.urgent, icon: ShieldCheck, color: "hsl(0 84% 48%)", bg: "hsl(0 84% 60% / 0.1)" },
              { label: "Барномарезишуда", value: kpi.scheduled, icon: Clock, color: "hsl(38 92% 40%)", bg: "hsl(38 92% 50% / 0.1)" },
              { label: "Чорабиниҳои оянда", value: kpi.upcomingEvents, icon: CalendarDays, color: PRIMARY, bg: PRIMARY + "18" },
              { label: "Миёнаи хониш/паём", value: kpi.avgReadRate, icon: Eye, color: "hsl(217 91% 48%)", bg: "hsl(217 91% 60% / 0.1)" },
            ].map(k => (
              <div key={k.label} className="flex items-center gap-2.5 rounded-2xl px-3.5 py-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="h-9 w-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: k.bg }}><k.icon className="h-4 w-4" style={{ color: k.color }} /></div>
                <div className="min-w-0"><p className="text-[18px] font-black leading-none" style={{ color: k.color }}>{k.value}</p><p className="text-[10px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{k.label}</p></div>
              </div>
            ))}
          </div>

          {/* ── Сохтори манбаъ ── */}
          {structureBreakdown.length > 0 && (
            <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>Тақсимот аз рӯи сохтор</p>
              <div className="flex flex-wrap gap-2">
                {structureBreakdown.map(s => (
                  <button key={s.key} onClick={() => setStructureFilter(structureFilter === s.key ? "all" : s.key)}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-[11.5px] font-semibold transition-all"
                    style={{ background: structureFilter === s.key ? s.color + "20" : "hsl(var(--background))", border: `1.5px solid ${structureFilter === s.key ? s.color + "60" : "hsl(var(--border))"}`, color: structureFilter === s.key ? s.color : "hsl(var(--foreground))" }}>
                    <span className="h-2 w-2 rounded-full flex-shrink-0" style={{ background: s.color }} />{s.label}<span className="opacity-70">{s.count}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ── Tabs ── */}
          <div className="no-print flex items-center gap-1 p-1 rounded-2xl w-fit" style={{ background: "hsl(var(--muted)/0.6)" }}>
            {TABS.map(t => (
              <button key={t.key} onClick={() => setTab(t.key)} className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-[12px] font-semibold transition-all"
                style={tab === t.key ? { background: "hsl(var(--card))", color: "hsl(var(--foreground))", boxShadow: "0 1px 6px hsl(var(--foreground)/0.08)" } : { color: "hsl(var(--muted-foreground))" }}>
                <t.icon className="h-3.5 w-3.5" />{t.label}{t.count > 0 && <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: PRIMARY + "18", color: PRIMARY }}>{t.count}</span>}
              </button>
            ))}
          </div>

          {tab === "history" ? (
            <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
              {d.auditHistory.length === 0 ? (
                <div className="py-16 flex flex-col items-center gap-2"><History className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} /><p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳанӯз таърих нест</p></div>
              ) : d.auditHistory.map((h, i) => (
                <div key={h.id} className="flex items-center gap-3 px-5 py-3" style={{ borderTop: i > 0 ? "1px solid hsl(var(--border)/0.5)" : "none" }}>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md flex-shrink-0" style={{ background: PRIMARY + "18", color: PRIMARY }}>{AUDIT_ACTION_LABEL[h.action] ?? h.action}</span>
                  <span className="text-[12px] flex-1" style={{ color: "hsl(var(--foreground))" }}>{h.entity_type === "calendar_event" ? "Чорабинӣ" : "Паём"}{h.new_values && typeof h.new_values === "object" && "title" in h.new_values ? `: ${(h.new_values as { title?: string }).title}` : ""}</span>
                  <span className="text-[10.5px] flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>{fmtDateTime(h.created_at)}</span>
                </div>
              ))}
            </div>
          ) : (
            <>
              {/* ── Филтрҳо ── */}
              <div className="no-print flex flex-wrap gap-2 items-center">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                  <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Ҷустуҷӯ..." className="h-9 pl-9 pr-3 w-full rounded-xl text-[12.5px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
                </div>
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger className="h-9 rounded-xl text-[11.5px] w-[160px]"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="all">Ҳама категорияҳо</SelectItem>{Object.entries(CATEGORY_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
                </Select>
                {structureFilter !== "all" && (
                  <button onClick={() => setStructureFilter("all")} className="flex items-center gap-1 h-9 px-2.5 rounded-xl text-[11px] font-semibold" style={{ background: "hsl(var(--muted))", color: "hsl(var(--foreground))" }}><X className="h-3 w-3" />{STRUCTURE_LABEL[structureFilter as StructureKey]}</button>
                )}
              </div>
              <p className="text-[11px] px-1" style={{ color: "hsl(var(--muted-foreground))" }}>{filtered.length} натиҷа</p>

              {/* ── Фид ── */}
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
                {filtered.length === 0 ? (
                  <div className="py-16 flex flex-col items-center gap-3 text-center"><Megaphone className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} /><p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Ҳеҷ чиз ёфт нашуд</p></div>
                ) : filtered.map((item, i) => {
                  const catColor = item.category ? CATEGORY_COLOR[item.category] : STRUCTURE_COLOR[item.structure];
                  return (
                    <div key={`${item.kind}-${item.id}`} onClick={() => openView(item)} className="flex items-start gap-3 px-5 py-3.5 cursor-pointer transition-colors hover:bg-[hsl(var(--accent)/0.3)]" style={{ borderTop: i > 0 ? "1px solid hsl(var(--border)/0.5)" : "none" }}>
                      <div className="h-9 w-9 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: catColor + "18" }}>
                        {item.kind === "event" ? <CalendarDays className="h-4 w-4" style={{ color: catColor }} /> : item.isPinned ? <Pin className="h-4 w-4" style={{ color: catColor }} /> : <Megaphone className="h-4 w-4" style={{ color: catColor }} />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{item.title}</p>
                          {item.category && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: CATEGORY_COLOR[item.category] + "18", color: CATEGORY_COLOR[item.category] }}>{CATEGORY_LABEL[item.category]}</span>}
                          {item.priority === "urgent" && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: PRIORITY_COLOR.urgent + "18", color: PRIORITY_COLOR.urgent }}>ФАВРӢ</span>}
                          {item.isPinned && <Pin className="h-3 w-3" style={{ color: "hsl(38 92% 40%)" }} />}
                          {item.attachmentUrl && <Paperclip className="h-3 w-3" style={{ color: "hsl(var(--muted-foreground))" }} />}
                          {item.isExpired && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: "hsl(0 84% 60% / 0.12)", color: "hsl(0 84% 48%)" }}>ГУЗАШТ</span>}
                          {item.isUpcoming && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: PRIMARY + "18", color: PRIMARY }}>ОЯНДА</span>}
                        </div>
                        <p className="text-[11.5px] mt-1 line-clamp-1" style={{ color: "hsl(var(--muted-foreground))" }}>{item.body}</p>
                        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: STRUCTURE_COLOR[item.structure] + "18", color: STRUCTURE_COLOR[item.structure] }}>{STRUCTURE_LABEL[item.structure]}</span>
                          <span className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{item.authorName} · {fmtDateTime(item.createdAt)}</span>
                          {item.audienceChips.slice(0, 3).map((c, ci) => <span key={ci} className="text-[10px] px-1.5 py-0.5 rounded-md" style={{ background: "hsl(var(--muted))", color: "hsl(var(--foreground))" }}>{c}</span>)}
                          {item.audienceChips.length > 3 && <span className="text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>+{item.audienceChips.length - 3}</span>}
                          {item.kind === "announcement" && <span className="text-[10px] flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}><Eye className="h-2.5 w-2.5" />{item.readCount}{item.requiresAck && <><CheckCheck className="h-2.5 w-2.5 ml-1" />{item.ackCount}</>}</span>}
                        </div>
                      </div>
                      <div className="no-print flex items-center gap-1 flex-shrink-0">
                        {item.kind === "announcement" && !item.isArchived && (
                          <button onClick={e => { e.stopPropagation(); togglePin(item); }} className="h-7 w-7 rounded-md flex items-center justify-center hover:bg-[hsl(var(--muted))]">{item.isPinned ? <PinOff className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} /> : <Pin className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />}</button>
                        )}
                        {item.kind === "announcement" && (item.isArchived ? (
                          <button onClick={e => { e.stopPropagation(); handleRestore(item); }} className="h-7 w-7 rounded-md flex items-center justify-center hover:bg-[hsl(var(--muted))]"><ArchiveRestore className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} /></button>
                        ) : (
                          <button onClick={e => { e.stopPropagation(); handleArchive(item); }} className="h-7 w-7 rounded-md flex items-center justify-center hover:bg-[hsl(var(--muted))]"><Archive className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} /></button>
                        ))}
                        <button onClick={e => { e.stopPropagation(); handleDelete(item); }} className="h-7 w-7 rounded-md flex items-center justify-center hover:bg-[hsl(0_84%_60%/0.1)]"><Trash2 className="h-3.5 w-3.5" style={{ color: "hsl(0 84% 48%)" }} /></button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}

      <ComposeWizard open={composeOpen} onClose={() => setComposeOpen(false)} data={d} />

      {/* ════ Compose: Чорабинӣ ════ */}
      <Dialog open={eventDialogOpen} onOpenChange={o => !o && setEventDialogOpen(false)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Чорабинии нав — аз номи Ректор</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <input value={eventForm.title} onChange={e => setEventForm(f => ({ ...f, title: e.target.value }))} placeholder="Унвон *" className="h-9 px-3 w-full rounded-lg text-[13px]" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
            <textarea value={eventForm.description} onChange={e => setEventForm(f => ({ ...f, description: e.target.value }))} placeholder="Тавсиф" rows={3} className="px-3 py-2 w-full rounded-lg text-[12.5px] resize-vertical" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
            <div className="grid grid-cols-2 gap-3">
              <Select value={eventForm.type} onValueChange={v => setEventForm(f => ({ ...f, type: v }))}>
                <SelectTrigger className="h-9 rounded-lg text-[12.5px]"><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(EVENT_TYPE_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
              </Select>
              <input value={eventForm.location} onChange={e => setEventForm(f => ({ ...f, location: e.target.value }))} placeholder="Макон" className="h-9 px-3 w-full rounded-lg text-[12.5px]" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input type="datetime-local" value={eventForm.start_at} onChange={e => setEventForm(f => ({ ...f, start_at: e.target.value }))} className="h-9 px-3 w-full rounded-lg text-[12.5px]" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
              <input type="datetime-local" value={eventForm.end_at} onChange={e => setEventForm(f => ({ ...f, end_at: e.target.value }))} className="h-9 px-3 w-full rounded-lg text-[12.5px]" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
            </div>
            <Select value={eventForm.faculty_id} onValueChange={v => setEventForm(f => ({ ...f, faculty_id: v }))}>
              <SelectTrigger className="h-9 rounded-lg text-[12.5px]"><SelectValue placeholder="Ҳамаи донишгоҳ" /></SelectTrigger>
              <SelectContent>{d.faculties.map(f => <SelectItem key={f.id} value={f.id}>{f.name_tg}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setEventDialogOpen(false)} className="h-9 px-4 rounded-lg text-[12.5px] font-semibold" style={{ border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}>Бекор</button>
            <button onClick={handleSaveEvent} disabled={eventBusy} className="flex-1 h-9 rounded-lg text-[12.5px] font-bold disabled:opacity-50" style={{ background: PRIMARY, color: "white" }}>{eventBusy ? "Илова карда истодааст..." : "Илова кардан"}</button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ════ View ════ */}
      <Dialog open={!!viewTarget} onOpenChange={o => !o && setViewTarget(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          {viewTarget && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: STRUCTURE_COLOR[viewTarget.structure] + "18", color: STRUCTURE_COLOR[viewTarget.structure] }}>{STRUCTURE_LABEL[viewTarget.structure]}</span>
                  {viewTarget.category && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: CATEGORY_COLOR[viewTarget.category] + "18", color: CATEGORY_COLOR[viewTarget.category] }}>{CATEGORY_LABEL[viewTarget.category]}</span>}
                  {viewTarget.priority && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: PRIORITY_COLOR[viewTarget.priority] + "18", color: PRIORITY_COLOR[viewTarget.priority] }}>{PRIORITY_LABEL[viewTarget.priority]}</span>}
                </div>
                <DialogTitle>{viewTarget.title}</DialogTitle>
              </DialogHeader>
              <p className="text-[13px] leading-relaxed whitespace-pre-wrap" style={{ color: "hsl(var(--foreground))" }}>{viewTarget.body}</p>

              {attachmentUrl && (
                <a href={attachmentUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 mt-2 px-3 py-2 rounded-lg text-[12px] font-semibold w-fit" style={{ background: PRIMARY + "12", color: PRIMARY }}>
                  <Paperclip className="h-3.5 w-3.5" />{(viewTarget.raw as { attachment_name?: string }).attachment_name ?? "Замима"}
                </a>
              )}

              {viewTarget.kind === "announcement" && (
                <div className="grid grid-cols-2 gap-2 mt-3">
                  <div className="rounded-lg p-2.5 text-center" style={{ background: "hsl(var(--background))" }}><p className="text-[16px] font-black" style={{ color: "hsl(var(--foreground))" }}>{viewTarget.readCount}</p><p className="text-[9.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>хонда шуд</p></div>
                  <div className="rounded-lg p-2.5 text-center" style={{ background: "hsl(var(--background))" }}><p className="text-[16px] font-black" style={{ color: "hsl(var(--foreground))" }}>{viewTarget.ackCount}</p><p className="text-[9.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>тасдиқ шуд</p></div>
                </div>
              )}

              <div className="mt-3 pt-3 space-y-1.5" style={{ borderTop: "1px solid hsl(var(--border))" }}>
                <p className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Муаллиф: <span className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>{viewTarget.authorName}</span>{viewTarget.authorRole && ` (${ROLE_LABEL[viewTarget.authorRole]})`}</p>
                {viewTarget.kind === "event" ? (
                  <>
                    <p className="text-[11.5px] flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}><Clock className="h-3 w-3" />{fmtDateTime((viewTarget.raw as EventRow).start_at)} — {fmtDateTime((viewTarget.raw as EventRow).end_at)}</p>
                    {(viewTarget.raw as EventRow).location && <p className="text-[11.5px] flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}><MapPin className="h-3 w-3" />{(viewTarget.raw as EventRow).location}</p>}
                  </>
                ) : (
                  <p className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Нашр шуд: {fmtDate(viewTarget.createdAt)}</p>
                )}
                {viewTarget.audienceChips.length > 0 && <p className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳадафҳо: {viewTarget.audienceChips.join(", ")}</p>}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
