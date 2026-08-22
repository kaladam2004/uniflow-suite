import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { initials } from "@/lib/utils";

export interface PrintSection {
  title: string;
  columns: { key: string; label: string }[];
  rows: Record<string, unknown>[];
}

/** Ҳуҷҷати чопии A4 — фақат ҳангоми чоп намоён (display:none дар экран, дар
 *  @media print намоён мешавад — src/index.css). Аз саҳифаи интерактивӣ
 *  комилан ҷудост, аз ин рӯ "screenshot" нест — layout-и мустақили чопист. */
export function PrintView({
  role, photoUrl, firstName, lastName, headline, idText, badges, infoRows, sections, qrPayload, universityName,
}: {
  role: "teacher" | "student";
  photoUrl?: string | null; firstName?: string | null; lastName?: string | null;
  headline: string; idText: string; badges: string[];
  infoRows: { label: string; value: string }[];
  sections: PrintSection[];
  qrPayload: string; universityName?: string;
}) {
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => { QRCode.toDataURL(qrPayload, { margin: 1, width: 160 }).then(setQr).catch(() => setQr(null)); }, [qrPayload]);

  return (
    <div className="p360-print">
      <div className="p360-print-header flex items-center gap-2 pb-2" style={{ borderBottom: "1px solid #ccc" }}>
        <img src="/logoUMS.jpg" alt="" className="h-8 w-8 rounded" />
        <div>
          <p className="text-[11px] font-bold text-black">{universityName || "SMART UMS"}</p>
          <p className="text-[9px] text-gray-500">{role === "teacher" ? "Профили хизматии омӯзгор" : "Профили академии донишҷӯ"}</p>
        </div>
      </div>

      <div className="p360-print-footer flex items-center justify-between pt-1.5 text-[8.5px] text-gray-400" style={{ borderTop: "1px solid #ccc" }}>
        <span>SMART UMS · Тавлид шуд: {new Date().toLocaleDateString("tg-TJ")}</span>
        <span>Ҳуҷҷати расмии система</span>
      </div>

      <div className="pt-4">
        <div className="p360-print-section flex items-start gap-4 pb-4" style={{ borderBottom: "1px solid #ddd" }}>
          {photoUrl ? (
            <img src={photoUrl} alt="" className="h-20 w-20 rounded object-cover flex-shrink-0" style={{ border: "1px solid #ddd" }} />
          ) : (
            <div className="h-20 w-20 rounded flex items-center justify-center flex-shrink-0 text-lg font-bold text-gray-500" style={{ background: "#eef0f5" }}>{initials(lastName, firstName)}</div>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-[17px] font-bold text-black">{lastName} {firstName}</p>
            <p className="text-[11px] text-gray-600 mt-0.5">{headline}</p>
            <p className="text-[10px] text-gray-400 mt-0.5 font-mono">{idText}</p>
            <p className="text-[9.5px] text-gray-600 mt-1.5">{badges.join("  ·  ")}</p>
          </div>
          {qr && <img src={qr} alt="QR" className="h-16 w-16 flex-shrink-0" />}
        </div>

        <div className="p360-print-section grid grid-cols-2 gap-x-6 gap-y-1.5 py-4" style={{ borderBottom: "1px solid #ddd" }}>
          {infoRows.map((r, i) => (
            <div key={i} className="flex justify-between text-[10px] py-1" style={{ borderBottom: "1px dotted #eee" }}>
              <span className="text-gray-500">{r.label}</span>
              <span className="font-semibold text-black">{r.value || "—"}</span>
            </div>
          ))}
        </div>

        {sections.map((s, si) => (
          <div key={si} className="p360-print-section pt-4">
            <p className="text-[12px] font-bold text-black mb-2">{s.title}</p>
            {s.rows.length === 0 ? (
              <p className="text-[9.5px] text-gray-400 italic mb-2">Маълумот сабт нашудааст</p>
            ) : (
              <table className="w-full text-[9.5px]" style={{ borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "#1e3a8a" }}>
                    {s.columns.map(c => <th key={c.key} className="text-left text-white py-1.5 px-2 font-semibold">{c.label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {s.rows.map((row, ri) => (
                    <tr key={ri} style={{ background: ri % 2 ? "#f8f8fa" : "white", borderBottom: "1px solid #eee" }}>
                      {s.columns.map(c => <td key={c.key} className="py-1.5 px-2 text-black">{row[c.key] == null ? "—" : String(row[c.key])}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
