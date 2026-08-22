/**
 * OfficialDocumentCard — забони ягонаи визуалии "ҳуҷҷати расмии идорӣ" (A4),
 * ҳамон дараҷаи расмият, ки дар фармони декретӣ (RectorOrderViewerPage)
 * татбиқ шудааст: сарлавҳаи мутамарказ, рақами бақайдгирӣ, сана, матни
 * расмии рақамгузошташуда, имзо, ҷои муҳр (андозаи стандартӣ), QR-и
 * тасдиқ ва watermark-и лоиҳа. Истифода дар Rector Document Viewer ва
 * Super Admin Document Viewer — фарқ танҳо дар доираи ҳуқуқи қарор аст,
 * на дар намуди ҳуҷҷат.
 */
import { ShieldAlert } from "lucide-react";
import { UNIVERSITY_NAME } from "@/lib/documentDesign";

export interface OfficialDocumentCardProps {
  headerWord: string;
  docTypeLabel: string;
  typeColor: string;
  regNumber: string;
  regNumberLabel?: string;
  date: string;
  statusLabel: string;
  statusTone: { bg: string; color: string };
  leadTitle: string;
  points: string[];
  extraInfoRows?: { label: string; value: string }[];
  reviewNote?: { label: string; text: string } | null;
  readOnlyNotice?: string | null;
  signatoryRole: string;
  signatoryName: string | null;
  signatoryPending: boolean;
  preparedBy?: string | null;
  qrDataUrl?: string | null;
  showWatermark?: boolean;
}

export function OfficialDocumentCard({
  headerWord, docTypeLabel, typeColor, regNumber, regNumberLabel = "Рамзи бақайдгирӣ", date,
  statusLabel, statusTone, leadTitle, points, extraInfoRows, reviewNote, readOnlyNotice,
  signatoryRole, signatoryName, signatoryPending, preparedBy, qrDataUrl, showWatermark,
}: OfficialDocumentCardProps) {
  return (
    <div className="relative shadow-2xl" style={{ background: "white", color: "#111", minHeight: 900, padding: "56px 56px 80px" }}>
      {showWatermark && (
        <div className="no-print absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden">
          <span style={{ fontSize: 110, fontWeight: 900, color: "rgba(217, 119, 6, 0.1)", transform: "rotate(-28deg)", letterSpacing: 8, whiteSpace: "nowrap" }}>ЛОИҲА</span>
        </div>
      )}

      <div className="flex items-center gap-3 pb-4" style={{ borderBottom: "2px solid #1a1a1a" }}>
        <img src="/logoUMS.jpg" alt="" className="h-10 w-10 rounded flex-shrink-0 object-cover" onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
        <div>
          <p className="text-[15px] font-black" style={{ color: "#111" }}>{UNIVERSITY_NAME}</p>
          <p className="text-[10.5px]" style={{ color: "#666" }}>{docTypeLabel} · Ҳуҷҷати расмии идорӣ</p>
        </div>
      </div>

      <div className="text-center pt-8 pb-1">
        <h1 className="text-[24px] font-black tracking-[0.14em]" style={{ color: "#111" }}>{headerWord}</h1>
      </div>
      <div className="flex items-center justify-between text-[12px] pt-3 pb-1" style={{ color: "#333" }}>
        <span className="font-mono font-semibold">{regNumberLabel}: {regNumber}</span>
        <span>{date}</span>
      </div>
      <div className="text-center pb-6">
        <span className="inline-block text-[10.5px] font-bold px-3 py-1 rounded-full" style={{ background: statusTone.bg, color: statusTone.color }}>{statusLabel}</span>
      </div>

      {leadTitle && <p className="text-[13.5px] font-bold leading-relaxed mb-5 text-center" style={{ color: "#111" }}>{leadTitle}</p>}

      {points.length > 0 && (
        <ol className="space-y-3 mb-8">
          {points.map((p, i) => (
            <li key={i} className="text-[12.5px] leading-relaxed flex gap-2" style={{ color: "#222" }}>
              <span className="font-bold flex-shrink-0">{i + 1}.</span><span>{p}</span>
            </li>
          ))}
        </ol>
      )}

      {extraInfoRows && extraInfoRows.length > 0 && (
        <div className="grid grid-cols-2 gap-4 mb-6">
          {extraInfoRows.map((row, i) => (
            <div key={i} className="p-3 rounded-lg" style={{ background: "#f7f7f9" }}>
              <p className="text-[9.5px]" style={{ color: "#888" }}>{row.label}</p>
              <p className="text-[12.5px] font-bold mt-0.5" style={{ color: "#111" }}>{row.value}</p>
            </div>
          ))}
        </div>
      )}

      {reviewNote && (
        <div className="mb-6 p-3.5 rounded-xl" style={{ background: "#fdf6e8", border: "1px solid #f0ddb0" }}>
          <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: "#a1750a" }}>{reviewNote.label}</p>
          <p className="text-[12.5px]" style={{ color: "#111" }}>{reviewNote.text}</p>
        </div>
      )}

      {readOnlyNotice && (
        <div className="no-print mb-6 flex items-start gap-2.5 p-3.5 rounded-xl" style={{ background: "#f5f5f7", border: "1px solid #e5e5e5" }}>
          <ShieldAlert className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: "#999" }} />
          <p className="text-[11px] leading-relaxed" style={{ color: "#777" }}>{readOnlyNotice}</p>
        </div>
      )}

      {/* ── Имзо + Муҳр + QR ── */}
      <div className="flex items-end justify-between gap-6 mt-14 flex-wrap">
        <div>
          {!signatoryPending && signatoryName ? (
            <div className="flex items-end gap-3">
              <span className="text-[12px]" style={{ color: "#333" }}>{signatoryRole}:</span>
              <span className="text-[12px] border-b border-dotted w-24" style={{ borderColor: "#999" }} />
              <span className="text-[12.5px] font-bold" style={{ color: "#111" }}>{signatoryName}</span>
            </div>
          ) : !signatoryPending ? (
            <div className="flex items-end gap-3">
              <span className="text-[12px]" style={{ color: "#333" }}>{signatoryRole}:</span>
              <span className="text-[12px] border-b border-dotted w-24" style={{ borderColor: "#999" }} />
            </div>
          ) : (
            <p className="text-[11.5px] italic" style={{ color: "#999" }}>Ҳанӯз ба тасдиқи расмии {signatoryRole.toLowerCase()} нарасидааст</p>
          )}
          {preparedBy && <p className="text-[10px] mt-2" style={{ color: "#999" }}>Тартиб дода шуд: {preparedBy}</p>}
        </div>
        {qrDataUrl && (
          <div className="text-center flex-shrink-0">
            <img src={qrDataUrl} alt="QR" className="h-16 w-16" />
            <p className="text-[8px] mt-1" style={{ color: "#999" }}>Тасдиқи ҳаққонияти ҳуҷҷат</p>
          </div>
        )}
      </div>
      <div className="mt-6 h-20 w-20 rounded-full flex items-center justify-center flex-shrink-0" style={{ border: "1.5px dashed #999" }}>
        <span className="text-[8px] text-center leading-tight" style={{ color: "#aaa" }}>ҶОИ<br />МУҲР</span>
      </div>

      <div className="absolute left-0 right-0 bottom-0 flex items-center justify-between px-14 py-3 text-[9px]" style={{ borderTop: "1px solid #e5e5e5", color: "#999" }}>
        <span>{UNIVERSITY_NAME} · Тавлид шуд: {new Date().toLocaleDateString("tg-TJ")}</span>
        <span style={{ color: typeColor }} className="font-semibold">Ҳуҷҷати расмӣ</span>
      </div>
    </div>
  );
}
