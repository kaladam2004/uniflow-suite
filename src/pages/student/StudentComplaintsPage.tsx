import { useMemo, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  MessageSquareWarning, Send, Clock, Paperclip, MessageSquare, Inbox,
  CheckCircle2, XCircle, AlertCircle, ChevronRight, User, ShieldCheck, X,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const CATEGORY_LABEL: Record<string, string> = { academic: "Академӣ", dormitory: "Хобгоҳ", library: "Китобхона", discipline: "Интизом", other: "Дигар" };
const STATUS_META: Record<string, { label: string; badge: string; accent: string; icon: any }> = {
  submitted: { label: "Пешниҳодшуда", badge: "nx-badge-indigo", accent: "nx-accent-indigo", icon: Clock },
  in_review: { label: "Дар баррасӣ", badge: "nx-badge-amber", accent: "nx-accent-amber", icon: AlertCircle },
  resolved: { label: "Ҳалшуда", badge: "nx-badge-emerald", accent: "nx-accent-emerald", icon: CheckCircle2 },
  rejected: { label: "Радшуда", badge: "nx-badge-rose", accent: "nx-accent-rose", icon: XCircle },
};
const statusMeta = (s: string) => STATUS_META[s] ?? { label: s, badge: "nx-badge-indigo", accent: "nx-accent-indigo", icon: Clock };

interface ComplaintRow { id: string; category: string; subject: string; description: string; status: string; created_at: string; resolution_note: string | null; attachment_url: string | null; attachment_name: string | null }
interface ReplyRow { id: string; complaint_id: string; author_id: string; body: string; created_at: string }

export default function StudentComplaintsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [form, setForm] = useState({ category: "academic", subject: "", description: "" });
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<ComplaintRow | null>(null);
  const [replyDraft, setReplyDraft] = useState("");

  const { data: complaints = [], isLoading } = useQuery({
    queryKey: ["student-complaints", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("complaints")
        .select("id, category, subject, description, status, created_at, resolution_note, attachment_url, attachment_name")
        .eq("submitter_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) return [];
      return (data ?? []) as ComplaintRow[];
    },
  });

  const complaintIds = useMemo(() => complaints.map((c) => c.id), [complaints]);
  const { data: replies = [] } = useQuery({
    queryKey: ["student-complaint-replies", complaintIds.join(",")],
    enabled: complaintIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("complaint_replies")
        .select("id, complaint_id, author_id, body, created_at")
        .in("complaint_id", complaintIds)
        .order("created_at", { ascending: true });
      if (error) return [];
      return (data ?? []) as ReplyRow[];
    },
  });

  const threadFor = (id: string) => replies.filter((r) => r.complaint_id === id);

  // Keep the sheet's selected complaint in sync with fresh query data (status/resolution can change).
  const liveSelected = selected ? complaints.find((c) => c.id === selected.id) ?? selected : null;

  const submit = useMutation({
    mutationFn: async () => {
      if (!form.subject.trim() || !form.description.trim()) throw new Error("Мавзӯъ ва тавзеҳ ҳатмианд");
      let attachment_url: string | null = null, attachment_name: string | null = null;
      if (file) {
        const path = `${user!.id}/${crypto.randomUUID()}-${file.name}`;
        const { error: upErr } = await supabase.storage.from("complaint-attachments").upload(path, file);
        if (upErr) toast.warning(`Замима бор нашуд (${upErr.message}) — шикоят бе замима фиристода мешавад`);
        else { attachment_url = path; attachment_name = file.name; }
      }
      const { error } = await supabase.from("complaints").insert({
        submitter_id: user!.id, category: form.category, subject: form.subject.trim(),
        description: form.description.trim(), status: "submitted", attachment_url, attachment_name,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["student-complaints"] });
      setForm({ category: "academic", subject: "", description: "" });
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      toast.success("Шикоят фиристода шуд");
    },
    onError: (e: Error) => toast.error(e.message || "Хатогӣ рух дод — матни шумо нигоҳ дошта шуд"),
  });

  const sendReply = useMutation({
    mutationFn: async ({ complaintId, body }: { complaintId: string; body: string }) => {
      const { error } = await supabase.from("complaint_replies").insert({ complaint_id: complaintId, author_id: user!.id, body, is_internal_note: false });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["student-complaint-replies"] });
      setReplyDraft("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const openAttachment = async (path: string) => {
    const { data, error } = await supabase.storage.from("complaint-attachments").createSignedUrl(path, 3600);
    if (error || !data) { toast.error("Замима боз нашуд"); return; }
    window.open(data.signedUrl, "_blank");
  };

  const sendCurrentReply = () => {
    const body = replyDraft.trim();
    if (!body || !liveSelected) return;
    sendReply.mutate({ complaintId: liveSelected.id, body });
  };

  return (
    <div className="space-y-5 max-w-6xl w-full mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 nx-fade-up">
        <div className="w-11 h-11 rounded-2xl nx-accent-cyan flex items-center justify-center">
          <MessageSquareWarning className="h-5 w-5" />
        </div>
        <div>
          <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
            Шикоят ва муроҷиат
          </p>
          <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            Муроҷиати шумо мустақим ба маъмурияти дахлдор мерасад
          </p>
        </div>
      </div>

      {/* New complaint composer */}
      <div className="nx-card p-5 space-y-3 nx-fade-up" style={{ animationDelay: "60ms" }}>
        <div className="flex items-center gap-2 mb-1">
          <MessageSquareWarning className="h-4 w-4" style={{ color: "hsl(var(--nx-indigo))" }} />
          <p className="text-[12.5px] font-bold" style={{ color: "hsl(var(--nx-t1))" }}>Шикояти нав</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-3">
          <Select value={form.category} onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}>
            <SelectTrigger className="h-10 rounded-lg bg-[hsl(var(--nx-overlay)/0.6)] border-[hsl(var(--nx-line))] text-[hsl(var(--nx-t1))]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(CATEGORY_LABEL).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            value={form.subject}
            onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
            placeholder="Мавзӯи шикоят *"
            className="h-10 rounded-lg bg-[hsl(var(--nx-overlay)/0.6)] border-[hsl(var(--nx-line))] text-[hsl(var(--nx-t1))] placeholder:text-[hsl(var(--nx-t4))]"
          />
        </div>

        <Textarea
          value={form.description}
          onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          placeholder="Тавзеҳи муфассал *"
          rows={4}
          className="rounded-lg bg-[hsl(var(--nx-overlay)/0.6)] border-[hsl(var(--nx-line))] text-[hsl(var(--nx-t1))] placeholder:text-[hsl(var(--nx-t4))]"
        />

        <div className="flex items-center gap-2 flex-wrap">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="nx-btn-ghost"
          >
            <Paperclip className="h-3.5 w-3.5" />{file ? "Иваз кардани замима" : "Замима илова кардан"}
          </button>
          {file && (
            <span
              className="text-[11px] flex items-center gap-1.5 px-2.5 py-1 rounded-lg"
              style={{ background: "hsl(var(--nx-overlay) / 0.6)", color: "hsl(var(--nx-t3))" }}
            >
              {file.name}
              <button
                type="button"
                onClick={() => { setFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}
                style={{ color: "hsl(var(--nx-t4))" }}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
        </div>

        <button
          onClick={() => submit.mutate()}
          disabled={submit.isPending}
          className="nx-btn-primary w-full justify-center disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Send className="h-4 w-4" />Фиристодан
        </button>
      </div>

      {/* Submitted complaints — click a row to open the full thread */}
      <div className="space-y-2 nx-fade-up" style={{ animationDelay: "120ms" }}>
        <p className="text-[12px] font-bold" style={{ color: "hsl(var(--nx-t2))" }}>
          Шикоятҳои фиристодаи шумо
        </p>
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2].map((i) => (
              <div key={i} className="nx-card p-4 animate-pulse h-20" />
            ))}
          </div>
        ) : complaints.length === 0 ? (
          <div className="nx-card p-10 flex flex-col items-center justify-center gap-2">
            <Inbox className="h-8 w-8 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
            <p className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--nx-t3))" }}>
              Ҳанӯз шикоят нафиристодаед
            </p>
          </div>
        ) : (
          complaints.map((c, i) => {
            const s = statusMeta(c.status);
            const SIcon = s.icon;
            const thread = threadFor(c.id);
            return (
              <div
                key={c.id}
                className="nx-card p-4 flex items-start gap-3.5 cursor-pointer nx-fade-up hover:bg-[hsl(var(--nx-overlay)/0.3)] transition-colors"
                style={{ animationDelay: `${i * 50 + 60}ms` }}
                onClick={() => { setSelected(c); setReplyDraft(""); }}
              >
                <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0", s.accent)}>
                  <SIcon className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-[13px] font-bold flex-1 min-w-0 truncate" style={{ color: "hsl(var(--nx-t1))" }}>{c.subject}</p>
                    <span className={cn("nx-badge flex-shrink-0", s.badge)}>{s.label}</span>
                  </div>
                  <p className="text-[11.5px] mt-0.5" style={{ color: "hsl(var(--nx-t3))" }}>{CATEGORY_LABEL[c.category] ?? c.category}</p>
                  <p className="text-[12px] mt-1 leading-relaxed line-clamp-2" style={{ color: "hsl(var(--nx-t3))" }}>{c.description}</p>
                  <div className="flex items-center gap-3 mt-1.5 text-[10.5px]" style={{ color: "hsl(var(--nx-t4))" }}>
                    <span className="flex items-center gap-1"><Clock className="h-2.5 w-2.5" />{new Date(c.created_at).toLocaleDateString("tg-TJ")}</span>
                    {(c.resolution_note || thread.length > 0) && (
                      <span className="flex items-center gap-1"><MessageSquare className="h-2.5 w-2.5" />{thread.length + (c.resolution_note ? 1 : 0)}</span>
                    )}
                    {c.attachment_url && <span className="flex items-center gap-1"><Paperclip className="h-2.5 w-2.5" />Замима</span>}
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 flex-shrink-0 mt-1" style={{ color: "hsl(var(--nx-t4))" }} />
              </div>
            );
          })
        )}
      </div>

      {/* Detail panel — one coherent thread: pinned official resolution, then replies */}
      <Sheet open={!!liveSelected} onOpenChange={(o) => { if (!o) { setSelected(null); setReplyDraft(""); } }}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-[480px] p-0 flex flex-col gap-0 bg-[hsl(var(--card))] border-[hsl(var(--nx-line))]"
        >
          {liveSelected && (() => {
            const s = statusMeta(liveSelected.status);
            const SIcon = s.icon;
            const thread = threadFor(liveSelected.id);
            return (
              <>
                <SheetHeader className="px-6 pt-6 pb-5 flex-shrink-0" style={{ borderBottom: "1px solid hsl(var(--nx-line))" }}>
                  <div className="flex items-start gap-3">
                    <div className={cn("h-10 w-10 flex items-center justify-center rounded-xl flex-shrink-0", s.accent)}>
                      <SIcon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 text-left flex-1">
                      <SheetTitle className="text-[15px] font-bold text-left" style={{ color: "hsl(var(--nx-t1))" }}>{liveSelected.subject}</SheetTitle>
                      <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                        <span className={cn("nx-badge", s.badge)}>{s.label}</span>
                        <span className="nx-badge nx-badge-indigo">{CATEGORY_LABEL[liveSelected.category] ?? liveSelected.category}</span>
                        <span className="text-[10.5px]" style={{ color: "hsl(var(--nx-t4))" }}>
                          {new Date(liveSelected.created_at).toLocaleDateString("tg-TJ")}
                        </span>
                      </div>
                    </div>
                  </div>
                </SheetHeader>

                <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                  {/* Original ticket description */}
                  <div className="rounded-xl p-3.5" style={{ background: "hsl(var(--nx-overlay) / 0.5)", border: "1px solid hsl(var(--nx-line))" }}>
                    <p className="text-[10px] font-bold uppercase tracking-wide mb-1.5 flex items-center gap-1" style={{ color: "hsl(var(--nx-t4))" }}>
                      <User className="h-3 w-3" /> Тавзеҳи шумо
                    </p>
                    <p className="text-[12.5px] leading-relaxed whitespace-pre-wrap" style={{ color: "hsl(var(--nx-t2))" }}>{liveSelected.description}</p>
                    {liveSelected.attachment_url && (
                      <button
                        onClick={() => openAttachment(liveSelected.attachment_url!)}
                        className="mt-2.5 flex items-center gap-1.5 text-[11.5px] font-semibold"
                        style={{ color: "hsl(var(--nx-indigo))" }}
                      >
                        <Paperclip className="h-3 w-3" />{liveSelected.attachment_name ?? "Замима"}
                      </button>
                    )}
                  </div>

                  {/* Thread: pinned resolution note + chronological replies */}
                  {(liveSelected.resolution_note || thread.length > 0) && (
                    <div className="space-y-2.5">
                      <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--nx-t4))" }}>Мукотиба</p>

                      {liveSelected.resolution_note && (
                        <div
                          className="rounded-xl p-3.5 flex gap-2.5"
                          style={{ background: "hsl(var(--nx-emerald) / 0.08)", border: "1px solid hsl(var(--nx-emerald) / 0.25)" }}
                        >
                          <ShieldCheck className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: "hsl(var(--nx-emerald))" }} />
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold uppercase tracking-wide mb-1" style={{ color: "hsl(var(--nx-emerald))" }}>Ҷавоби расмӣ</p>
                            <p className="text-[12.5px] leading-relaxed whitespace-pre-wrap" style={{ color: "hsl(var(--nx-t2))" }}>{liveSelected.resolution_note}</p>
                          </div>
                        </div>
                      )}

                      {thread.map((r) => {
                        const mine = r.author_id === user?.id;
                        return (
                          <div key={r.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                            <div
                              className="max-w-[85%] rounded-2xl px-3.5 py-2.5"
                              style={
                                mine
                                  ? { background: "var(--gradient-primary)", color: "white" }
                                  : { background: "hsl(var(--nx-overlay))", border: "1px solid hsl(var(--nx-line))", color: "hsl(var(--nx-t2))" }
                              }
                            >
                              <p className="text-[12px] leading-relaxed whitespace-pre-wrap">{r.body}</p>
                              <p className="text-[9.5px] mt-1" style={{ opacity: 0.7 }}>
                                {new Date(r.created_at).toLocaleDateString("tg-TJ")} · {new Date(r.created_at).toLocaleTimeString("tg-TJ", { hour: "2-digit", minute: "2-digit" })}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Reply composer */}
                <div className="flex-shrink-0 px-4 py-3.5" style={{ borderTop: "1px solid hsl(var(--nx-line))" }}>
                  <div className="flex items-center gap-2">
                    <input
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") sendCurrentReply(); }}
                      placeholder="Ҷавоб нависед..."
                      className="flex-1 h-10 px-3.5 rounded-xl text-[12.5px] outline-none"
                      style={{ background: "hsl(var(--nx-overlay) / 0.6)", border: "1px solid hsl(var(--nx-line))", color: "hsl(var(--nx-t1))" }}
                    />
                    <button
                      onClick={sendCurrentReply}
                      disabled={sendReply.isPending || !replyDraft.trim()}
                      className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0 text-white disabled:opacity-50"
                      style={{ background: "var(--gradient-primary)" }}
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </>
            );
          })()}
        </SheetContent>
      </Sheet>
    </div>
  );
}
