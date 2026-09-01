import { useMemo, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MessageSquareWarning, Send, Clock, Paperclip, MessageSquare, Inbox } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const CATEGORY_LABEL: Record<string, string> = { academic: "Академӣ", dormitory: "Хобгоҳ", library: "Китобхона", discipline: "Интизом", other: "Дигар" };
const STATUS_META: Record<string, { label: string; badge: string }> = {
  submitted: { label: "Пешниҳодшуда", badge: "nx-badge-indigo" },
  in_review: { label: "Дар баррасӣ", badge: "nx-badge-amber" },
  resolved: { label: "Ҳалшуда", badge: "nx-badge-emerald" },
  rejected: { label: "Радшуда", badge: "nx-badge-rose" },
};

interface ComplaintRow { id: string; category: string; subject: string; description: string; status: string; created_at: string; resolution_note: string | null; attachment_url: string | null; attachment_name: string | null }
interface ReplyRow { id: string; complaint_id: string; author_id: string; body: string; created_at: string }

export default function StudentComplaintsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [form, setForm] = useState({ category: "academic", subject: "", description: "" });
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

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
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["student-complaint-replies"] });
      setReplyDrafts((d) => ({ ...d, [vars.complaintId]: "" }));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const openAttachment = async (path: string) => {
    const { data, error } = await supabase.storage.from("complaint-attachments").createSignedUrl(path, 3600);
    if (error || !data) { toast.error("Замима боз нашуд"); return; }
    window.open(data.signedUrl, "_blank");
  };

  return (
    <div className="space-y-5 max-w-3xl">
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

      {/* New complaint form */}
      <div className="nx-card p-5 space-y-3 nx-fade-up" style={{ animationDelay: "60ms" }}>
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
        <Textarea
          value={form.description}
          onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          placeholder="Тавзеҳи муфассал *"
          rows={4}
          className="rounded-lg bg-[hsl(var(--nx-overlay)/0.6)] border-[hsl(var(--nx-line))] text-[hsl(var(--nx-t1))] placeholder:text-[hsl(var(--nx-t4))]"
        />
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="text-[11.5px] flex-1"
            style={{ color: "hsl(var(--nx-t3))" }}
          />
          {file && (
            <span className="text-[10.5px] flex items-center gap-1" style={{ color: "hsl(var(--nx-t4))" }}>
              <Paperclip className="h-3 w-3" />{file.name}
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

      {/* Submitted complaints */}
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
            const s = STATUS_META[c.status] ?? { label: c.status, badge: "nx-badge-indigo" };
            const thread = replies.filter((r) => r.complaint_id === c.id);
            return (
              <div
                key={c.id}
                className="nx-card p-4 space-y-2.5 nx-fade-up"
                style={{ animationDelay: `${i * 50 + 60}ms` }}
              >
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-bold flex-1" style={{ color: "hsl(var(--nx-t1))" }}>{c.subject}</span>
                  <span className={cn("nx-badge flex-shrink-0", s.badge)}>{s.label}</span>
                </div>
                <p className="text-[11.5px]" style={{ color: "hsl(var(--nx-t3))" }}>{CATEGORY_LABEL[c.category] ?? c.category}</p>
                <p className="text-[12px] leading-relaxed" style={{ color: "hsl(var(--nx-t2))" }}>{c.description}</p>

                {c.attachment_url && (
                  <button
                    onClick={() => openAttachment(c.attachment_url!)}
                    className="flex items-center gap-1.5 text-[11.5px] font-semibold"
                    style={{ color: "hsl(var(--nx-indigo))" }}
                  >
                    <Paperclip className="h-3 w-3" />{c.attachment_name ?? "Замима"}
                  </button>
                )}

                {c.resolution_note && (
                  <div className="rounded-xl p-3" style={{ background: "hsl(var(--nx-emerald) / 0.08)", border: "1px solid hsl(var(--nx-emerald) / 0.2)" }}>
                    <p className="text-[11px] font-bold uppercase tracking-wide mb-1" style={{ color: "hsl(var(--nx-emerald))" }}>Ҷавоб</p>
                    <p className="text-[12px]" style={{ color: "hsl(var(--nx-t2))" }}>{c.resolution_note}</p>
                  </div>
                )}

                <p className="text-[10.5px] flex items-center gap-1" style={{ color: "hsl(var(--nx-t4))" }}>
                  <Clock className="h-2.5 w-2.5" />{new Date(c.created_at).toLocaleDateString("tg-TJ")}
                </p>

                {thread.length > 0 && (
                  <div className="space-y-1.5 pt-2" style={{ borderTop: "1px solid hsl(var(--nx-line))" }}>
                    {thread.map((r) => (
                      <div key={r.id} className="text-[11.5px] px-3 py-2 rounded-lg" style={{ background: "hsl(var(--nx-overlay) / 0.6)" }}>
                        <span style={{ color: "hsl(var(--nx-t1))" }}>{r.body}</span>
                        <span className="ml-2 text-[9.5px]" style={{ color: "hsl(var(--nx-t4))" }}>
                          {new Date(r.created_at).toLocaleDateString("tg-TJ")}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <input
                    value={replyDrafts[c.id] ?? ""}
                    onChange={(e) => setReplyDrafts((d) => ({ ...d, [c.id]: e.target.value }))}
                    placeholder="Ҷавоб нависед..."
                    className="flex-1 h-9 px-3 rounded-lg text-[11.5px] outline-none"
                    style={{ background: "hsl(var(--nx-overlay) / 0.6)", border: "1px solid hsl(var(--nx-line))", color: "hsl(var(--nx-t1))" }}
                  />
                  <button
                    onClick={() => { const body = (replyDrafts[c.id] ?? "").trim(); if (body) sendReply.mutate({ complaintId: c.id, body }); }}
                    disabled={sendReply.isPending}
                    className="h-9 w-9 rounded-lg flex items-center justify-center flex-shrink-0 text-white disabled:opacity-50"
                    style={{ background: "var(--gradient-primary)" }}
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
