/**
 * DocumentViewerPage — Official Document Viewer барои 6 намуди ҳуҷҷат
 * (ба ғайр аз Фармон, ки шакли декрети худро дар /rector/orders/:id дорад,
 * гарчанде ин ҷо низ ба сифати захира дастрас аст). Дараҷаи расмият бо
 * фармони декретӣ баробар аст: сарлавҳаи мутамарказ, рақами бақайдгирӣ,
 * матни рақамгузошташуда, имзо (воқеӣ, аз reviewed_by/approved_by), ҷои
 * муҳр, QR-и тасдиқ.
 *
 * Танҳо "curriculum_plan" воқеан қарордиҳанда аст (cp_modify RLS ба Ректор
 * иҷозат медиҳад) — панели қарор танҳо дар ин ҳолат намоён мешавад.
 */
import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import QRCode from "qrcode";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Printer, FileDown, Loader2, History, ExternalLink, FileWarning, ChevronRight } from "lucide-react";
import { exportDocumentPdf } from "@/lib/exportDocumentPdf";
import { OfficialDocumentCard } from "@/components/documents/OfficialDocumentCard";
import { DecisionActionBar } from "@/components/documents/DecisionActionBar";
import { useDocumentRecord, useDocumentAuditTrail } from "@/components/documents/useDocumentRecord";
import { buildDocumentContent } from "@/components/documents/buildDocumentContent";
import {
  DocType, DOC_SOURCES, STATUS_LABEL, STATUS_TONE, STATUS_STYLE, PRIMARY,
  fmtDate, fmtDateLong,
} from "./shared";

export default function DocumentViewerPage() {
  const { type, id } = useParams<{ type: DocType; id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { profile, user } = useAuth();
  const [pdfBusy, setPdfBusy] = useState(false);
  const [comment, setComment] = useState("");
  const [acting, setActing] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const src = type ? DOC_SOURCES[type] : undefined;

  const { data: record, isLoading } = useDocumentRecord(type, id);
  const { auditRows, actorName } = useDocumentAuditTrail(src?.table, id);

  const rectorName = `${profile?.last_name ?? ""} ${profile?.first_name ?? ""}`.trim() || "Ректор";

  const verifyPayload = type && id ? `${window.location.origin}/rector/documents/${type}/${id}` : "";
  useEffect(() => {
    if (!verifyPayload) return;
    QRCode.toDataURL(verifyPayload, { margin: 1, width: 160 }).then(setQrDataUrl).catch(() => setQrDataUrl(null));
  }, [verifyPayload]);

  /* ── Қарор (танҳо curriculum_plan) ── */
  const decide = async (action: "approved" | "archived" | "returned") => {
    if (!record || type !== "curriculum_plan" || !id) return;
    setActing(action);
    try {
      if (action === "returned") {
        const { error } = await supabase.from("audit_logs").insert({
          actor_id: user?.id ?? null, action: "curriculum_plan.returned",
          entity_type: "curriculum_plans", entity_id: id,
          new_values: { comment: comment || null, by: rectorName },
        } as never);
        if (error) throw error;
        toast.success("Барои ислоҳ баргардонида шуд — шарҳ дар Таърих сабт шуд");
      } else {
        const upd: Record<string, unknown> = { status: action };
        if (action === "approved") { upd.approved_at = new Date().toISOString(); upd.approved_by = user?.id ?? null; }
        const { error } = await supabase.from("curriculum_plans").update(upd as never).eq("id", id);
        if (error) throw error;
        const { error: auditError } = await supabase.from("audit_logs").insert({
          actor_id: user?.id ?? null, action: action === "approved" ? "curriculum_plan.approved" : "curriculum_plan.rejected",
          entity_type: "curriculum_plans", entity_id: id,
          new_values: { comment: comment || null, by: rectorName },
        } as never);
        toast.success(action === "approved" ? "Нақша тасдиқ шуд" : "Нақша рад карда шуд");
        if (auditError) toast.warning("Қарор сабт шуд, аммо сабти Audit Trail ноком гардид");
      }
      setComment("");
      qc.invalidateQueries({ queryKey: ["doc-viewer", type, id] });
      qc.invalidateQueries({ queryKey: ["doc-viewer-audit", src?.table, id] });
      qc.invalidateQueries({ queryKey: ["docs-curricula"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Хатои сабти қарор");
    } finally {
      setActing(null);
    }
  };

  const content = useMemo(() => {
    if (!record || !type) return null;
    return buildDocumentContent(type, record, "/rector");
  }, [record, type]);

  const status = String(record?.status ?? "—");
  const statusLabel = type ? (STATUS_LABEL[type]?.[status] ?? status) : status;
  const tone = STATUS_TONE[status] ?? "neutral";

  const handleDownloadPdf = async () => {
    if (!content || !record || !src) return;
    setPdfBusy(true);
    try {
      await exportDocumentPdf({
        headerWord: content.headerWord,
        docTypeLabel: src.label,
        regNumberLabel: content.regNumberLabel,
        regNumber: content.regNumber,
        date: fmtDate(String(record.created_at ?? "")),
        statusLabel,
        leadTitle: content.leadTitle,
        points: content.points,
        bodyNote: content.bodyNote,
        signatoryRole: content.signatoryRole,
        signatoryName: content.signatoryName,
        signatoryPending: content.signatoryPending,
        preparedBy: content.preparedBy,
        qrPayload: verifyPayload,
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Хатои сохтани PDF");
    } finally {
      setPdfBusy(false);
    }
  };

  if (!src) {
    return <div className="max-w-lg mx-auto py-20 text-center"><FileWarning className="h-10 w-10 mx-auto mb-3" style={{ color: "hsl(var(--muted-foreground))" }} /><p style={{ color: "hsl(var(--foreground))" }}>Намуди ҳуҷҷат номаълум</p></div>;
  }
  if (isLoading || !record) {
    if (!isLoading && !record) {
      return (
        <div className="max-w-lg mx-auto py-20 text-center space-y-3">
          <FileWarning className="h-10 w-10 mx-auto" style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Ҳуҷҷат ёфт нашуд</p>
          <button onClick={() => navigate("/rector/orders")} className="text-[12.5px] font-semibold" style={{ color: PRIMARY }}>← Бозгашт</button>
        </div>
      );
    }
    return <div className="max-w-5xl mx-auto space-y-4 py-6"><Skeleton className="h-9 w-40 rounded-xl" /><Skeleton className="h-[900px] w-full rounded-2xl" /></div>;
  }

  const canDecide = src.decidable && status === "draft";
  const showWatermark = tone === "warning";

  return (
    <div className="pb-16">
      <div className="no-print flex items-center justify-between gap-3 mb-5 flex-wrap">
        <button onClick={() => navigate(-1)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-semibold hover:bg-[hsl(var(--accent))]" style={{ color: "hsl(var(--muted-foreground))" }}>
          <ArrowLeft className="h-4 w-4" />Бозгашт
        </button>
        <div className="flex items-center gap-2">
          <button onClick={() => window.print()} className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-[12px] font-semibold" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}>
            <Printer className="h-3.5 w-3.5" />Чоп
          </button>
          <button onClick={handleDownloadPdf} disabled={pdfBusy} className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-[12px] font-semibold text-white disabled:opacity-60" style={{ background: PRIMARY }}>
            {pdfBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5" />}Боргирии PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-6 items-start">
        <div className="mx-auto w-full" style={{ maxWidth: 780 }}>
          <OfficialDocumentCard
            headerWord={content?.headerWord ?? ""}
            docTypeLabel={src.label}
            typeColor={src.color}
            regNumber={content?.regNumber ?? "—"}
            regNumberLabel={content?.regNumberLabel}
            date={fmtDateLong(String(record.created_at ?? ""))}
            statusLabel={statusLabel}
            statusTone={STATUS_STYLE[tone]}
            leadTitle={content?.leadTitle ?? ""}
            points={content?.points ?? []}
            reviewNote={content?.bodyNote ? { label: "Матн иловагӣ", text: content.bodyNote } : null}
            readOnlyNotice={!src.decidable ? `Ин ҳуҷҷат танҳо барои мушоҳида аст. Мутобиқи RLS-и система, Ректор дар ин намуди ҳуҷҷат ҳуқуқи тасдиқ/рад надорад — қарор танҳо аз ҷониби мақомоти дахлдор (${content?.signatoryRole ?? "мақоми дахлдор"}) гирифта мешавад.` : null}
            signatoryRole={content?.signatoryRole ?? "—"}
            signatoryName={content?.signatoryName ?? null}
            signatoryPending={content?.signatoryPending ?? true}
            preparedBy={content?.preparedBy}
            qrDataUrl={qrDataUrl}
            showWatermark={showWatermark}
          />

          {canDecide && (
            <DecisionActionBar
              comment={comment}
              onCommentChange={setComment}
              onReturn={() => decide("returned")}
              onReject={() => decide("archived")}
              onApprove={() => decide("approved")}
              acting={acting}
            />
          )}
        </div>

        <div className="no-print space-y-4">
          {content?.navTarget && (
            <button onClick={() => navigate(content.navTarget!.href)} className="w-full rounded-2xl p-4 flex items-center gap-2 text-left" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <ExternalLink className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
              <span className="text-[12px] font-medium flex-1" style={{ color: "hsl(var(--foreground))" }}>{content.navTarget.label}</span>
              <ChevronRight className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
            </button>
          )}

          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="px-4 py-3 flex items-center gap-2" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <History className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              <h3 className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Таърих / Audit Trail</h3>
            </div>
            <div className="p-3">
              {!auditRows || auditRows.length === 0 ? (
                <p className="text-[11.5px] italic px-1" style={{ color: "hsl(var(--muted-foreground))" }}>Ягон амали сабтшуда нест</p>
              ) : (
                <div className="space-y-2.5">
                  {auditRows.map(r => (
                    <div key={r.id} className="text-[11.5px]">
                      <p className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>{r.action}</p>
                      <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{actorName(r.actor_id)} · {fmtDate(r.created_at)}</p>
                      {r.new_values && typeof r.new_values === "object" && "comment" in r.new_values && r.new_values.comment ? (
                        <p className="text-[11px] italic mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>«{String(r.new_values.comment)}»</p>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
