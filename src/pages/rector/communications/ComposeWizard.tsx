import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Sparkles, PenLine, Loader2, Paperclip, X, Users, Send, CalendarClock,
  ShieldCheck, Eye,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { aiGenerateAnnouncement, aiReviewDraft } from "./aiCompose";
import {
  CATEGORY_LABEL, PRIORITY_LABEL, ROLE_LABEL, TARGETABLE_ROLES, getErrorMessage,
  type Category, type Priority, type useCommunicationCenterData,
} from "./useCommunicationCenterData";

const PRIMARY = "hsl(243 75% 59%)";
type Data = ReturnType<typeof useCommunicationCenterData>;

/* Барои он ки "меҳнати кардаи Ректор" ҳангоми хатогии нашр ё пӯшидани
   тасодуфии равзана гум нашавад — пешнавис дар localStorage нигоҳ дошта
   мешавад ва танҳо баъд аз нашри МУВАФФАҚ пок карда мешавад. */
const DRAFT_KEY = "rector-comm-draft-v1";
interface SavedDraft { title: string; body: string; category: Category; priority: Priority; reviewNote: string }

interface Targeting {
  all: boolean; students: boolean; teachers: boolean; parents: boolean; staff: boolean;
  facultyIds: string[]; groupIds: string[]; roles: string[];
}
const EMPTY_TARGETING: Targeting = { all: false, students: false, teachers: false, parents: false, staff: false, facultyIds: [], groupIds: [], roles: [] };

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-all"
      style={active ? { background: PRIMARY + "1c", border: `1.5px solid ${PRIMARY}70`, color: PRIMARY } : { background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}>
      {children}
    </button>
  );
}

export function ComposeWizard({ open, onClose, data }: { open: boolean; onClose: () => void; data: Data }) {
  const [method, setMethod] = useState<"ai" | "manual">("ai");
  const [aiTopic, setAiTopic] = useState("");
  const [aiGoal, setAiGoal] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<Category>("announcement");
  const [priority, setPriority] = useState<Priority>("normal");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewNote, setReviewNote] = useState("");
  const [targeting, setTargeting] = useState<Targeting>({ ...EMPTY_TARGETING, all: true });
  const [publishMode, setPublishMode] = useState<"now" | "scheduled">("now");
  const [scheduledAt, setScheduledAt] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [requiresAck, setRequiresAck] = useState(false);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setMethod("ai"); setAiTopic(""); setAiGoal(""); setTitle(""); setBody(""); setCategory("announcement"); setPriority("normal");
    setReviewNote(""); setTargeting({ ...EMPTY_TARGETING, all: true }); setPublishMode("now"); setScheduledAt(""); setExpiresAt("");
    setIsPinned(false); setRequiresAck(false); setAttachmentFile(null);
  };
  // Бекор кардан ё нашри муваффақ — пешнавис аллакай коркард шуд, лозим нест
  const handleClose = () => { reset(); onClose(); };

  /* Ҳангоми кушодани равзана — агар пешнависи захирашуда бошад, барқарор кун */
  useEffect(() => {
    if (!open) return;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as SavedDraft;
      if (saved.title || saved.body) {
        setMethod("manual"); setTitle(saved.title); setBody(saved.body);
        setCategory(saved.category ?? "announcement"); setPriority(saved.priority ?? "normal"); setReviewNote(saved.reviewNote ?? "");
        toast.info("Пешнависи қаблан навишташуда барқарор карда шуд");
      }
    } catch { /* пешнависи вайроншуда — нодида мегирем */ }
  }, [open]);

  /* Ҳар тағйирот дар унвон/матн — худкор захира, то ҳангоми хатогӣ ё
     пӯшидани тасодуфӣ кор гум нашавад */
  useEffect(() => {
    if (!open) return;
    if (!title.trim() && !body.trim()) { localStorage.removeItem(DRAFT_KEY); return; }
    const draft: SavedDraft = { title, body, category, priority, reviewNote };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  }, [open, title, body, category, priority, reviewNote]);

  const handleAiGenerate = async () => {
    if (!aiTopic.trim()) { toast.error("Мавзӯъро нависед"); return; }
    setAiBusy(true);
    const draft = await aiGenerateAnnouncement(aiTopic, aiGoal);
    setAiBusy(false);
    if (!draft) { toast.error("AI ҷавоб надод — лутфан дастӣ нависед"); setMethod("manual"); return; }
    setTitle(draft.title); setBody(draft.body);
    if (["announcement", "news", "event", "urgent", "system"].includes(draft.category)) setCategory(draft.category as Category);
    if (["low", "normal", "high", "urgent"].includes(draft.priority)) setPriority(draft.priority as Priority);
    toast.success("Пешнависи AI омода шуд — пеш аз нашр тафтиш кунед");
  };

  const handleAiReview = async () => {
    if (!body.trim()) { toast.error("Аввал матнро нависед"); return; }
    setReviewBusy(true);
    const audienceLabel = targeting.all ? "Ҳама донишгоҳ" : "Аудиторияи интихобшуда";
    const result = await aiReviewDraft(title, body, audienceLabel);
    setReviewBusy(false);
    if (!result) { toast.error("AI дастрас нест — матни шумо бе тафтиш мемонад"); return; }
    setBody(result.correctedBody);
    setReviewNote(result.note);
    toast.success("AI матнро тафтиш кард");
  };

  const targets = useMemo(() => {
    if (targeting.all) return [{ audience: "all" }];
    const out: { audience: string; faculty_id?: string; group_id?: string; target_role?: string }[] = [];
    if (targeting.students) out.push({ audience: "students" });
    if (targeting.teachers) out.push({ audience: "teachers" });
    if (targeting.parents) out.push({ audience: "parents" });
    if (targeting.staff) out.push({ audience: "staff" });
    targeting.facultyIds.forEach(id => out.push({ audience: "faculty", faculty_id: id }));
    targeting.groupIds.forEach(id => out.push({ audience: "group", group_id: id }));
    targeting.roles.forEach(r => out.push({ audience: "role", target_role: r }));
    return out;
  }, [targeting]);

  const recipientCount = useMemo(() => data.estimateRecipients(targeting), [data, targeting]);

  const toggleFaculty = (id: string) => setTargeting(t => ({ ...t, facultyIds: t.facultyIds.includes(id) ? t.facultyIds.filter(x => x !== id) : [...t.facultyIds, id] }));
  const toggleGroup = (id: string) => setTargeting(t => ({ ...t, groupIds: t.groupIds.includes(id) ? t.groupIds.filter(x => x !== id) : [...t.groupIds, id] }));
  const toggleRole = (r: string) => setTargeting(t => ({ ...t, roles: t.roles.includes(r) ? t.roles.filter(x => x !== r) : [...t.roles, r] }));

  const handleSubmit = async () => {
    if (!title.trim() || !body.trim()) { toast.error("Унвон ва матн ҳатмианд"); return; }
    if (targets.length === 0) { toast.error("Ҳадди ақал як ҳадафи расонидан интихоб кунед"); return; }
    if (publishMode === "scheduled" && !scheduledAt) { toast.error("Вақти нашрро таъин кунед"); return; }
    setBusy(true);
    try {
      // Замима ихтиёрист — агар бор нашавад, худи паём набояд гум шавад,
      // танҳо бе замима нашр мешавад.
      let attachment_url: string | null = null, attachment_name: string | null = null;
      if (attachmentFile) {
        const path = `${crypto.randomUUID()}-${attachmentFile.name}`;
        const { error: upErr } = await supabase.storage.from("announcement-attachments").upload(path, attachmentFile);
        if (upErr) toast.warning(`Замима бор нашуд (${getErrorMessage(upErr)}) — паём бе замима нашр мешавад`);
        else { attachment_url = path; attachment_name = attachmentFile.name; }
      }
      await data.createCampaign.mutateAsync({
        title, body, category, priority, targets,
        is_pinned: isPinned, requires_ack: requiresAck,
        expires_at: expiresAt || null,
        published_at: publishMode === "scheduled" ? new Date(scheduledAt).toISOString() : new Date().toISOString(),
        is_published: publishMode === "now",
        attachment_url, attachment_name,
      });
      localStorage.removeItem(DRAFT_KEY);
      toast.success(publishMode === "now" ? `Паём аз номи шумо нашр шуд — ${recipientCount} қабулкунанда` : "Паём барномарезӣ шуд");
      handleClose();
    } catch (e) {
      toast.error(getErrorMessage(e), { description: "Матни шумо нигоҳ дошта шуд — равзанаро пӯшед ҳам, дафъаи оянда бармегардад." });
    }
    finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={o => !o && handleClose()}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader><DialogTitle className="flex items-center gap-2"><Send className="h-4 w-4" style={{ color: PRIMARY }} />Паёми нав — аз номи Ректор</DialogTitle></DialogHeader>

        {/* ── 1. Роҳи эҷод ── */}
        <div className="flex items-center gap-1 p-1 rounded-xl mt-1" style={{ background: "hsl(var(--muted)/0.6)" }}>
          <button onClick={() => setMethod("ai")} className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-[12.5px] font-semibold transition-all"
            style={method === "ai" ? { background: "hsl(var(--card))", color: PRIMARY, boxShadow: "0 1px 4px hsl(var(--foreground)/0.08)" } : { color: "hsl(var(--muted-foreground))" }}>
            <Sparkles className="h-3.5 w-3.5" />Бо AI
          </button>
          <button onClick={() => setMethod("manual")} className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-[12.5px] font-semibold transition-all"
            style={method === "manual" ? { background: "hsl(var(--card))", color: PRIMARY, boxShadow: "0 1px 4px hsl(var(--foreground)/0.08)" } : { color: "hsl(var(--muted-foreground))" }}>
            <PenLine className="h-3.5 w-3.5" />Дастӣ
          </button>
        </div>

        {method === "ai" && (
          <div className="space-y-2.5 p-3.5 rounded-xl mt-2.5" style={{ background: PRIMARY + "0a", border: `1px solid ${PRIMARY}30` }}>
            <input value={aiTopic} onChange={e => setAiTopic(e.target.value)} placeholder="Мавзӯъ: масалан, огоҳинома дар бораи таътили зимистона..."
              className="h-9 px-3 w-full rounded-lg text-[12.5px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
            <input value={aiGoal} onChange={e => setAiGoal(e.target.value)} placeholder="Ҳадаф (ихтиёрӣ): чиро мехоҳед қабулкунандагон бидонанд ё анҷом диҳанд..."
              className="h-9 px-3 w-full rounded-lg text-[12.5px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
            <button onClick={handleAiGenerate} disabled={aiBusy} className="w-full h-9 rounded-lg text-[12.5px] font-bold flex items-center justify-center gap-2 disabled:opacity-60" style={{ background: PRIMARY, color: "white" }}>
              {aiBusy ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />Тавлид карда истодааст...</> : <><Sparkles className="h-3.5 w-3.5" />Тавлид кун</>}
            </button>
          </div>
        )}

        {/* ── 2. Мазмун ── */}
        <div className="space-y-2.5 mt-3">
          <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Унвон *"
            className="h-9 px-3 w-full rounded-lg text-[13px] font-semibold" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
          <textarea value={body} onChange={e => setBody(e.target.value)} placeholder="Матн *" rows={5}
            className="px-3 py-2 w-full rounded-lg text-[12.5px] resize-vertical" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
          {method === "manual" && (
            <button onClick={handleAiReview} disabled={reviewBusy} className="flex items-center gap-1.5 h-8 px-3 rounded-lg text-[11.5px] font-semibold disabled:opacity-60" style={{ background: "hsl(var(--card))", border: `1px solid ${PRIMARY}40`, color: PRIMARY }}>
              {reviewBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <ShieldCheck className="h-3 w-3" />}AI тафтиш кун (услуб, имло, хатар)
            </button>
          )}
          {reviewNote && <p className="text-[11px] italic px-1" style={{ color: "hsl(38 92% 40%)" }}>AI: {reviewNote}</p>}
        </div>

        {/* ── 3. Категория ва аҳамият ── */}
        <div className="grid grid-cols-2 gap-3 mt-3">
          <div>
            <label className="text-[10.5px] font-semibold mb-1 block" style={{ color: "hsl(var(--muted-foreground))" }}>Категория</label>
            <Select value={category} onValueChange={v => setCategory(v as Category)}>
              <SelectTrigger className="h-9 rounded-lg text-[12.5px]"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(CATEGORY_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-[10.5px] font-semibold mb-1 block" style={{ color: "hsl(var(--muted-foreground))" }}>Аҳамият</label>
            <Select value={priority} onValueChange={v => setPriority(v as Priority)}>
              <SelectTrigger className="h-9 rounded-lg text-[12.5px]"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(PRIORITY_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>

        {/* ── 4. Ҳадафи расонидан (бисёрҳадафа) ── */}
        <div className="mt-3.5">
          <label className="text-[10.5px] font-semibold mb-1.5 flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}><Users className="h-3 w-3" />Ҳадафи расонидан (якчанд интихоб мумкин)</label>
          <div className="flex flex-wrap gap-1.5 mb-2">
            <Chip active={targeting.all} onClick={() => setTargeting(t => ({ ...EMPTY_TARGETING, all: !t.all }))}>Ҳама донишгоҳ</Chip>
            {!targeting.all && (
              <>
                <Chip active={targeting.students} onClick={() => setTargeting(t => ({ ...t, students: !t.students }))}>Донишҷӯён</Chip>
                <Chip active={targeting.teachers} onClick={() => setTargeting(t => ({ ...t, teachers: !t.teachers }))}>Омӯзгорон</Chip>
                <Chip active={targeting.parents} onClick={() => setTargeting(t => ({ ...t, parents: !t.parents }))}>Волидайн</Chip>
                <Chip active={targeting.staff} onClick={() => setTargeting(t => ({ ...t, staff: !t.staff }))}>Кормандони шуъбаҳо</Chip>
              </>
            )}
          </div>
          {!targeting.all && (
            <div className="space-y-2">
              <div>
                <p className="text-[10px] mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>Нақшҳои роҳбарикунанда</p>
                <div className="flex flex-wrap gap-1.5">{TARGETABLE_ROLES.map(r => <Chip key={r} active={targeting.roles.includes(r)} onClick={() => toggleRole(r)}>{ROLE_LABEL[r]}</Chip>)}</div>
              </div>
              <div>
                <p className="text-[10px] mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>Факултети мушаххас</p>
                <div className="flex flex-wrap gap-1.5">{data.faculties.map(f => <Chip key={f.id} active={targeting.facultyIds.includes(f.id)} onClick={() => toggleFaculty(f.id)}>{f.name_tg}</Chip>)}</div>
              </div>
              <div>
                <p className="text-[10px] mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>Гурӯҳи мушаххас</p>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">{data.groups.slice(0, 40).map(g => <Chip key={g.id} active={targeting.groupIds.includes(g.id)} onClick={() => toggleGroup(g.id)}>{g.name}</Chip>)}</div>
              </div>
            </div>
          )}
        </div>

        {/* ── 5. Замонбандӣ ва танзимот ── */}
        <div className="grid grid-cols-2 gap-3 mt-3.5">
          <div>
            <label className="text-[10.5px] font-semibold mb-1 block" style={{ color: "hsl(var(--muted-foreground))" }}>Нашр</label>
            <Select value={publishMode} onValueChange={v => setPublishMode(v as "now" | "scheduled")}>
              <SelectTrigger className="h-9 rounded-lg text-[12.5px]"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="now">Ҳозир</SelectItem><SelectItem value="scheduled">Дар вақти муайян</SelectItem></SelectContent>
            </Select>
          </div>
          {publishMode === "scheduled" ? (
            <div>
              <label className="text-[10.5px] font-semibold mb-1 block" style={{ color: "hsl(var(--muted-foreground))" }}>Вақти нашр *</label>
              <input type="datetime-local" value={scheduledAt} onChange={e => setScheduledAt(e.target.value)} className="h-9 px-3 w-full rounded-lg text-[12.5px]" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
            </div>
          ) : (
            <div>
              <label className="text-[10.5px] font-semibold mb-1 block" style={{ color: "hsl(var(--muted-foreground))" }}>Мӯҳлати амал</label>
              <input type="date" value={expiresAt} onChange={e => setExpiresAt(e.target.value)} className="h-9 px-3 w-full rounded-lg text-[12.5px]" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-4 mt-3">
          <label className="flex items-center gap-2 text-[12px] font-semibold cursor-pointer"><input type="checkbox" checked={isPinned} onChange={e => setIsPinned(e.target.checked)} className="h-4 w-4 rounded" style={{ accentColor: PRIMARY }} />Дар боло сабт кардан</label>
          <label className="flex items-center gap-2 text-[12px] font-semibold cursor-pointer"><input type="checkbox" checked={requiresAck} onChange={e => setRequiresAck(e.target.checked)} className="h-4 w-4 rounded" style={{ accentColor: PRIMARY }} />Талаби тасдиқи қабул</label>
        </div>

        {/* ── 6. Замима ── */}
        <div className="mt-3">
          <label className="text-[10.5px] font-semibold mb-1 flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}><Paperclip className="h-3 w-3" />Замима (ихтиёрӣ)</label>
          {attachmentFile ? (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
              <span className="text-[12px] flex-1 truncate">{attachmentFile.name}</span>
              <button onClick={() => setAttachmentFile(null)}><X className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} /></button>
            </div>
          ) : (
            <input type="file" onChange={e => setAttachmentFile(e.target.files?.[0] ?? null)} className="text-[12px]" />
          )}
        </div>

        {/* ── 7. Пешнамоиш ── */}
        <div className="mt-4 p-4 rounded-xl" style={{ background: "hsl(var(--background))", border: "1px dashed hsl(var(--border))" }}>
          <p className="text-[10px] font-black uppercase tracking-widest mb-2 flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}><Eye className="h-3 w-3" />Пешнамоиш</p>
          <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{title || "(унвон)"}</p>
          <p className="text-[11.5px] mt-1 line-clamp-2" style={{ color: "hsl(var(--muted-foreground))" }}>{body || "(матн)"}</p>
          <div className="flex items-center gap-3 mt-3 pt-3" style={{ borderTop: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-1.5"><Users className="h-3.5 w-3.5" style={{ color: PRIMARY }} /><span className="text-[13px] font-black" style={{ color: PRIMARY }}>{recipientCount}</span><span className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>қабулкунанда</span></div>
            <div className="flex items-center gap-1.5"><CalendarClock className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} /><span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{publishMode === "now" ? "Ҳозир" : scheduledAt ? new Date(scheduledAt).toLocaleString("tg-TJ") : "—"}</span></div>
          </div>
          <p className="text-[10px] mt-2" style={{ color: "hsl(var(--muted-foreground))" }}>Канал: дар-барнома (фаъол) · Email/SMS/Push — дастрас нест</p>
        </div>

        <div className="flex gap-2 mt-4 pt-3" style={{ borderTop: "1px solid hsl(var(--border))" }}>
          <button onClick={handleClose} className="h-9 px-4 rounded-lg text-[12.5px] font-semibold" style={{ border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}>Бекор</button>
          <button onClick={handleSubmit} disabled={busy} className="flex-1 h-9 rounded-lg text-[12.5px] font-bold disabled:opacity-50 flex items-center justify-center gap-2" style={{ background: PRIMARY, color: "white" }}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}{publishMode === "now" ? "Нашр кардан" : "Барномарезӣ кардан"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
