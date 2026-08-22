/**
 * AdminDocumentViewerPage — Ягона Document Viewer барои Document & Approval
 * Operations Center (/super-admin/documents/:type/:id). Ҳамон дараҷаи
 * расмият, ки дар фармони декретӣ татбиқ шудааст (OfficialDocumentCard) —
 * фарқ танҳо дар доираи ҳуқуқ: Super Admin бар 5 намуди ҳуҷҷат (на танҳо
 * як) ҳуқуқи воқеии тасдиқ/рад/баргардонӣ дорад (ADMIN_DECIDABLE, аз рӯи
 * RLS-и воқеӣ санҷидашуда).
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
import { PRIMARY } from "@/lib/documentDesign";
import { DocType, DOC_SOURCES, STATUS_LABEL, STATUS_TONE, STATUS_STYLE, fmtDate, fmtDateLong } from "@/pages/rector/documents/shared";
import { ADMIN_DECIDABLE } from "./decisionConfig";

const READ_ONLY_REASON: Partial<Record<DocType, string>> = {
  contract: "Шартномаҳо тавассути раванди пардохт/регистратор идора мешаванд, на тасдиқи дархост.",
  announcement: "Эълонҳо тавассути раванди нашр идора мешаванд (/super-admin/announcements), на тасдиқи дархост.",
};

export default function AdminDocumentViewerPage() {
  const { type, id } = useParams<{ type: DocType; id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { profile, user } = useAuth();
  const [pdfBusy, setPdfBusy] = useState(false);
  const [comment, setComment] = useState("");
  const [acting, setActing] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const src = type ? DOC_SOURCES[type] : undefined;
  const decCfg = type ? ADMIN_DECIDABLE[type] : undefined;

  const { data: record, isLoading } = useDocumentRecord(type, id);
  const { auditRows, actorName } = useDocumentAuditTrail(decCfg?.table ?? src?.table, id);

  const actorLabel = `${profile?.last_name ?? ""} ${profile?.first_name ?? ""}`.trim() || "Маъмур";

  const status = String(record?.status ?? "—");
  const canDecide = !!decCfg && decCfg.pendingStatuses.includes(status);

  const verifyPayload = type && id ? `${window.location.origin}/super-admin/documents/${type}/${id}` : "";
  useEffect(() => {
    if (!verifyPayload) return;
    QRCode.toDataURL(verifyPayload, { margin: 1, width: 160 }).then(setQrDataUrl).catch(() => setQrDataUrl(null));
  }, [verifyPayload]);

  const decide = async (kind: "approve" | "reject" | "return") => {
    if (!decCfg || !record || !type || !id) return;
    setActing(kind);
    try {
      const newStatus = kind === "approve" ? decCfg.approveStatus : kind === "reject" ? decCfg.rejectStatus : decCfg.returnStatus;
      const upd: Record<string, unknown> = { status: newStatus };
      if (type === "curriculum_plan" && kind === "approve") { upd.approved_at = new Date().toISOString(); upd.approved_by = user?.id ?? null; }
      if (type === "order" && newStatus === "issued") upd.issued_at = new Date().toISOString();
      const { error } = await supabase.from(decCfg.table as never).update(upd as never).eq("id", id);
      if (error) throw error;

      const { error: auditError } = await supabase.from("audit_logs").insert({
        actor_id: user?.id ?? null,
        action: `${type}.${kind === "approve" ? "approved" : kind === "reject" ? "rejected" : "returned"}`,
        entity_type: decCfg.table, entity_id: id,
        new_values: { status: newStatus, comment: comment || null, by: actorLabel },
      } as never);

      toast.success(kind === "approve" ? "Тасдиқ шуд" : kind === "reject" ? "Рад карда шуд" : "Барои ислоҳ баргардонида шуд");
      if (auditError) toast.warning("Қарор сабт шуд, аммо сабти Audit Trail ноком гардид");

      setComment("");
      qc.invalidateQueries({ queryKey: ["doc-viewer", type, id] });
      qc.invalidateQueries({ queryKey: ["doc-viewer-audit", decCfg.table, id] });
      qc.invalidateQueries({ queryKey: ["aoc-syllabi"] });
      qc.invalidateQueries({ queryKey: ["aoc-orders"] });
      qc.invalidateQueries({ queryKey: ["aoc-dorms"] });
      qc.invalidateQueries({ queryKey: ["aoc-books"] });
      qc.invalidateQueries({ queryKey: ["aoc-plans"] });
      qc.invalidateQueries({ queryKey: ["docs-orders"] });
      qc.invalidateQueries({ queryKey: ["docs-syllabi"] });
      qc.invalidateQueries({ queryKey: ["docs-dorms"] });
      qc.invalidateQueries({ queryKey: ["docs-books"] });
      qc.invalidateQueries({ queryKey: ["docs-curricula"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Хатои сабти қарор");
    } finally {
      setActing(null);
    }
  };

  const content = useMemo(() => {
    if (!record || !type) return null;
    return buildDocumentContent(type, record, "/super-admin");
  }, [record, type]);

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
          <button onClick={() => navigate("/super-admin/approvals")} className="text-[12.5px] font-semibold" style={{ color: PRIMARY }}>← Бозгашт</button>
        </div>
      );
    }
    return <div className="max-w-5xl mx-auto space-y-4 py-6"><Skeleton className="h-9 w-40 rounded-xl" /><Skeleton className="h-[900px] w-full rounded-2xl" /></div>;
  }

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
            readOnlyNotice={!decCfg ? (READ_ONLY_REASON[type!] ?? "Ин намуди ҳуҷҷат дар Document & Approval Operations Center танҳо барои мушоҳида аст.") : null}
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
              onReturn={() => decide("return")}
              onReject={() => decide("reject")}
              onApprove={() => decide("approve")}
              acting={acting === "return" ? "returned" : acting === "reject" ? "archived" : acting === "approve" ? "approved" : null}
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
