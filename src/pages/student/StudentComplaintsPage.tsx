import { useMemo, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { MessageSquareWarning, Send, Clock, Paperclip, MessageSquare } from "lucide-react";
import { toast } from "sonner";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fromTable(name: string) { return (supabase as any).from(name); }

const CATEGORY_LABEL: Record<string, string> = { academic: "Академӣ", dormitory: "Хобгоҳ", library: "Китобхона", discipline: "Интизом", other: "Дигар" };
const STATUS_LABEL: Record<string, { label: string; tone: string }> = {
  submitted: { label: "Пешниҳодшуда", tone: "hsl(243 75% 59%)" }, in_review: { label: "Дар баррасӣ", tone: "hsl(38 92% 40%)" },
  resolved: { label: "Ҳалшуда", tone: "hsl(160 84% 30%)" }, rejected: { label: "Радшуда", tone: "hsl(0 84% 48%)" },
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
      const { data, error } = await fromTable("complaints").select("id, category, subject, description, status, created_at, resolution_note, attachment_url, attachment_name").eq("submitter_id", user!.id).order("created_at", { ascending: false });
      if (error) return [];
      return (data ?? []) as ComplaintRow[];
    },
  });

  const complaintIds = useMemo(() => complaints.map(c => c.id), [complaints]);
  const { data: replies = [] } = useQuery({
    queryKey: ["student-complaint-replies", complaintIds.join(",")],
    enabled: complaintIds.length > 0,
    queryFn: async () => {
      const { data, error } = await fromTable("complaint_replies").select("id, complaint_id, author_id, body, created_at").in("complaint_id", complaintIds).order("created_at", { ascending: true });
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
      const { error } = await fromTable("complaints").insert({ submitter_id: user!.id, category: form.category, subject: form.subject.trim(), description: form.description.trim(), status: "submitted", attachment_url, attachment_name });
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
      const { error } = await fromTable("complaint_replies").insert({ complaint_id: complaintId, author_id: user!.id, body, is_internal_note: false });
      if (error) throw error;
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["student-complaint-replies"] });
      setReplyDrafts(d => ({ ...d, [vars.complaintId]: "" }));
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
      <div className="flex items-center gap-3 nx-fade-up">
        <div className="w-11 h-11 rounded-2xl nx-accent-cyan flex items-center justify-center">
          <MessageSquareWarning className="h-5 w-5" />
        </div>
        <div>
          <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Шикоят ва муроҷиат</p>
          <p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Муроҷиати шумо мустақим ба маъмурияти дахлдор мерасад</p>
        </div>
      </div>

      <div className="rounded-2xl p-5 space-y-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v }))}>
          <SelectTrigger className="h-10 rounded-lg"><SelectValue /></SelectTrigger>
          <SelectContent>{Object.entries(CATEGORY_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
        </Select>
        <Input value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} placeholder="Мавзӯи шикоят *" className="h-10 rounded-lg" />
        <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Тавзеҳи муфассал *" rows={4} className="rounded-lg" />
        <div className="flex items-center gap-2">
          <input ref={fileInputRef} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={e => setFile(e.target.files?.[0] ?? null)} className="text-[11.5px] flex-1" />
          {file && <span className="text-[10.5px] flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}><Paperclip className="h-3 w-3" />{file.name}</span>}
        </div>
        <Button onClick={() => submit.mutate()} disabled={submit.isPending} className="w-full h-10 rounded-lg gap-2">
          <Send className="h-4 w-4" />Фиристодан
        </Button>
      </div>

      <div className="space-y-2">
        <p className="text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Шикоятҳои фиристодаи шумо</p>
        {isLoading ? (
          <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Боргирӣ...</p>
        ) : complaints.length === 0 ? (
          <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳанӯз шикоят нафиристодаед</p>
        ) : complaints.map(c => {
          const s = STATUS_LABEL[c.status] ?? { label: c.status, tone: "hsl(var(--muted-foreground))" };
          const thread = replies.filter(r => r.complaint_id === c.id);
          return (
            <div key={c.id} className="rounded-xl p-3.5 space-y-2" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-semibold flex-1" style={{ color: "hsl(var(--foreground))" }}>{c.subject}</span>
                <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-md flex-shrink-0" style={{ background: s.tone + "18", color: s.tone }}>{s.label}</span>
              </div>
              <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{CATEGORY_LABEL[c.category] ?? c.category}</p>
              {c.attachment_url && (
                <button onClick={() => openAttachment(c.attachment_url!)} className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: "hsl(243 75% 59%)" }}>
                  <Paperclip className="h-3 w-3" />{c.attachment_name ?? "Замима"}
                </button>
              )}
              {c.resolution_note && <p className="text-[11px]" style={{ color: "hsl(160 84% 30%)" }}>Ҷавоб: {c.resolution_note}</p>}
              <p className="text-[10px] flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}><Clock className="h-2.5 w-2.5" />{new Date(c.created_at).toLocaleDateString("tg-TJ")}</p>

              {thread.length > 0 && (
                <div className="space-y-1 pt-1" style={{ borderTop: "1px solid hsl(var(--border)/0.6)" }}>
                  {thread.map(r => (
                    <div key={r.id} className="text-[11px] px-2.5 py-1.5 rounded-lg" style={{ background: "hsl(var(--background))" }}>
                      <span style={{ color: "hsl(var(--foreground))" }}>{r.body}</span>
                      <span className="ml-2 text-[9.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{new Date(r.created_at).toLocaleDateString("tg-TJ")}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <input value={replyDrafts[c.id] ?? ""} onChange={e => setReplyDrafts(d => ({ ...d, [c.id]: e.target.value }))} placeholder="Ҷавоб нависед..." className="flex-1 h-8 px-2.5 rounded-lg text-[11.5px]" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
                <button onClick={() => { const body = (replyDrafts[c.id] ?? "").trim(); if (body) sendReply.mutate({ complaintId: c.id, body }); }} disabled={sendReply.isPending} className="h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0 disabled:opacity-50" style={{ background: "hsl(243 75% 59%)", color: "white" }}>
                  <MessageSquare className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
