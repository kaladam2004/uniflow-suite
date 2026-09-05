import { useState } from "react";
import { toast } from "sonner";
import {
  ClipboardCheck, Loader2, Send, Check, X, Rocket, Clock, GitCompare,
} from "lucide-react";
import i18n from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { logAudit } from "@/lib/auditLog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { useConfirm } from "@/components/smart";
import {
  useOwnFacultyId, useScheduleVersions, useScheduleVersionActors,
  type ScheduleVersionRow, type ScheduleVersionStatus,
} from "./useScheduleVersions";
import { AIScheduleVersionDiffDialog } from "./AIScheduleVersionDiffDialog";

const STATUS_LABEL: Record<ScheduleVersionStatus, { tg: string; ru: string; bg: string; color: string }> = {
  draft:            { tg: "Лоиҳа",            ru: "Черновик",     bg: "hsl(var(--muted))",            color: "hsl(var(--muted-foreground))" },
  pending_approval: { tg: "Интизори тасдиқ",  ru: "На согласовании", bg: "hsl(38 92% 50% / 0.12)",    color: "hsl(38 84% 36%)" },
  approved:         { tg: "Тасдиқшуда",       ru: "Согласовано",  bg: "hsl(217 91% 60% / 0.12)",      color: "hsl(217 80% 48%)" },
  published:        { tg: "Нашршуда",         ru: "Опубликовано", bg: "hsl(160 70% 36% / 0.12)",      color: "hsl(160 68% 28%)" },
  rejected:         { tg: "Радшуда",          ru: "Отклонено",    bg: "hsl(346 78% 52% / 0.12)",      color: "hsl(346 76% 42%)" },
};

export default function AIScheduleApprovalsPage() {
  const isRu = i18n.language === "ru";
  const { hasAnyRole } = useAuth();
  const facultyId = useOwnFacultyId();
  const { data: versions = [], isLoading, error, invalidate } = useScheduleVersions(facultyId);
  const { data: actorNames } = useScheduleVersionActors(versions);
  const { confirm, dialog } = useConfirm();
  const canApprove = hasAnyRole(["super_admin", "dean", "rector"]);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<ScheduleVersionRow | null>(null);
  const [diffTarget, setDiffTarget] = useState<ScheduleVersionRow | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const actionable = versions.filter((v) => v.status !== "published" && v.status !== "rejected");

  const submit = async (v: ScheduleVersionRow) => {
    setBusyId(v.id);
    try {
      const { data, error: rpcErr } = await supabase.rpc("submit_schedule_version_for_approval", { p_version_id: v.id });
      if (rpcErr) throw rpcErr;
      if ((data as any)?.ok === false) throw new Error("Failed");
      void logAudit({ action: "schedule_version.submitted", resource_type: "schedule_version", resource_id: v.id, details: { group_id: v.group_id, version_no: v.version_no } });
      toast.success(isRu ? "Отправлено на согласование" : "Барои тасдиқ фиристода шуд");
      invalidate();
    } catch (e: any) {
      toast.error(e.message ?? (isRu ? "Ошибка" : "Хатогӣ"));
    } finally {
      setBusyId(null);
    }
  };

  const approve = async (v: ScheduleVersionRow) => {
    if (!(await confirm({ title: isRu ? "Согласовать версию?" : "Версияро тасдиқ мекунед?", description: `${v.group_name} · v${v.version_no}` }))) return;
    setBusyId(v.id);
    try {
      const { data, error: rpcErr } = await supabase.rpc("approve_schedule_version", { p_version_id: v.id });
      if (rpcErr) throw rpcErr;
      if ((data as any)?.ok === false) throw new Error("Failed");
      void logAudit({ action: "schedule_version.approved", resource_type: "schedule_version", resource_id: v.id, details: { group_id: v.group_id, version_no: v.version_no } });
      toast.success(isRu ? "Согласовано" : "Тасдиқ шуд");
      invalidate();
    } catch (e: any) {
      toast.error(e.message ?? (isRu ? "Ошибка" : "Хатогӣ"));
    } finally {
      setBusyId(null);
    }
  };

  const reject = async () => {
    if (!rejectTarget || !rejectReason.trim()) return;
    setBusyId(rejectTarget.id);
    try {
      const { data, error: rpcErr } = await supabase.rpc("reject_schedule_version", { p_version_id: rejectTarget.id, p_reason: rejectReason.trim() });
      if (rpcErr) throw rpcErr;
      if ((data as any)?.ok === false) throw new Error("Failed");
      void logAudit({ action: "schedule_version.rejected", resource_type: "schedule_version", resource_id: rejectTarget.id, details: { group_id: rejectTarget.group_id, version_no: rejectTarget.version_no, reason: rejectReason.trim() } });
      toast.success(isRu ? "Отклонено" : "Рад шуд");
      setRejectTarget(null);
      setRejectReason("");
      invalidate();
    } catch (e: any) {
      toast.error(e.message ?? (isRu ? "Ошибка" : "Хатогӣ"));
    } finally {
      setBusyId(null);
    }
  };

  const publish = async (v: ScheduleVersionRow) => {
    if (!(await confirm({ title: isRu ? "Опубликовать версию?" : "Версияро нашр мекунед?", description: isRu ? "Это заменит действующее расписание группы." : "Ин ҷадвали ҳозираи гурӯҳро иваз мекунад.", destructive: true }))) return;
    setBusyId(v.id);
    try {
      const { data, error: rpcErr } = await supabase.rpc("publish_schedule_version", { p_version_id: v.id });
      if (rpcErr) throw rpcErr;
      const r = data as any;
      if (r?.ok === false) throw new Error("Failed");
      void logAudit({ action: "schedule_version.published", resource_type: "schedule_version", resource_id: v.id, details: { group_id: v.group_id, version_no: v.version_no, inserted: r?.inserted, updated: r?.updated, deleted: r?.deleted } });
      toast.success(isRu ? `Опубликовано (+${r?.inserted} / ~${r?.updated} / -${r?.deleted})` : `Нашр шуд (+${r?.inserted} / ~${r?.updated} / -${r?.deleted})`);
      invalidate();
    } catch (e: any) {
      toast.error(e.message ?? (isRu ? "Ошибка" : "Хатогӣ"));
    } finally {
      setBusyId(null);
    }
  };

  if (!facultyId) {
    return <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}><p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Факултет муайян нашудааст</p></div>;
  }

  return (
    <div className="space-y-5 pb-10">
      {dialog}
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
          {isRu ? "Согласование" : "Тасдиқ ва мувофиқа"}
        </h1>
        <p className="mt-0.5 text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
          {isRu ? "Черновик → на согласовании → согласовано → опубликовано." : "Лоиҳа → интизори тасдиқ → тасдиқшуда → нашршуда."}
          {!canApprove && (isRu ? " Согласование доступно декану/ректору." : " Тасдиқ барои декан/ректор дастрас аст.")}
        </p>
      </div>

      {error ? (
        <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{(error as Error).message}</p>
        </div>
      ) : isLoading ? (
        <div className="flex h-40 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} /></div>
      ) : actionable.length === 0 ? (
        <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <ClipboardCheck className="mb-3 h-10 w-10" style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[13.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Нет версий, требующих действия" : "Версияе, ки амал талаб кунад, нест"}</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          {actionable.map((v) => {
            const st = STATUS_LABEL[v.status];
            const busy = busyId === v.id;
            return (
              <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{v.group_name}</span>
                    <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>v{v.version_no}</span>
                    <span className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ background: st.bg, color: st.color }}>{isRu ? st.ru : st.tg}</span>
                  </div>
                  <p className="mt-0.5 flex items-center gap-1 text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                    <Clock className="h-3 w-3" />
                    {new Date(v.created_at).toLocaleDateString(isRu ? "ru-RU" : "tg-TJ")}
                    {v.submitted_by && actorNames?.get(v.submitted_by) && ` · ${isRu ? "Отправил" : "Фиристод"}: ${actorNames.get(v.submitted_by)}`}
                  </p>
                </div>
                <div className="flex flex-shrink-0 items-center gap-2">
                  {v.status === "draft" && (
                    <Button size="sm" disabled={busy} onClick={() => submit(v)} className="h-8 gap-1.5 rounded-lg text-[11.5px]">
                      {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
                      {isRu ? "Отправить" : "Пешниҳод"}
                    </Button>
                  )}
                  {v.status === "pending_approval" && canApprove && (
                    <>
                      <Button size="sm" disabled={busy} onClick={() => approve(v)} className="h-8 gap-1.5 rounded-lg text-[11.5px]" style={{ background: "hsl(160 70% 36%)" }}>
                        <Check className="h-3 w-3" /> {isRu ? "Согласовать" : "Тасдиқ"}
                      </Button>
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => setRejectTarget(v)} className="h-8 gap-1.5 rounded-lg text-[11.5px]">
                        <X className="h-3 w-3" /> {isRu ? "Отклонить" : "Рад"}
                      </Button>
                    </>
                  )}
                  {v.status === "pending_approval" && !canApprove && (
                    <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Ожидает декана" : "Интизори декан"}</span>
                  )}
                  {v.status === "approved" && canApprove && (
                    <Button size="sm" disabled={busy} onClick={() => publish(v)} className="h-8 gap-1.5 rounded-lg text-[11.5px]" style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
                      {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Rocket className="h-3 w-3" />}
                      {isRu ? "Опубликовать" : "Нашр кардан"}
                    </Button>
                  )}
                  {(v.status === "approved" || v.status === "pending_approval") && (
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => setDiffTarget(v)} className="h-8 w-8 gap-0 rounded-lg p-0" title={isRu ? "До / После" : "Пеш аз / Баъд аз"}>
                      <GitCompare className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={!!rejectTarget} onOpenChange={(o) => { if (!o) { setRejectTarget(null); setRejectReason(""); } }}>
        <DialogContent className="rounded-2xl">
          <DialogHeader>
            <DialogTitle>{isRu ? "Причина отклонения" : "Сабаби рад кардан"}</DialogTitle>
            <DialogDescription>{rejectTarget?.group_name} · v{rejectTarget?.version_no}</DialogDescription>
          </DialogHeader>
          <Textarea rows={3} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder={isRu ? "Обязательно" : "Ҳатмӣ"} />
          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => { setRejectTarget(null); setRejectReason(""); }}>{isRu ? "Отмена" : "Бекор"}</Button>
            <Button variant="destructive" className="rounded-xl" disabled={!rejectReason.trim()} onClick={reject}>{isRu ? "Отклонить" : "Рад кардан"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {diffTarget && (
        <AIScheduleVersionDiffDialog
          versionId={diffTarget.id}
          groupId={diffTarget.group_id}
          semesterId={diffTarget.semester_id}
          onOpenChange={(o) => { if (!o) setDiffTarget(null); }}
          isRu={isRu}
        />
      )}
    </div>
  );
}
