/**
 * TranscriptDocument — ҳуҷҷати расмии академии A4 (транскрипт), на card
 * ё modal. Забони визуалӣ бо documentDesign.ts як хел (логотип, сарлавҳаи
 * мутамарказ, имзо, ҷои муҳр, QR), вале сохтор ҷадвалист (семестр→фан),
 * на рӯйхати банди рақамгузошташуда — барои ин OfficialDocumentCard
 * истифода нашуд, як компоненти алоҳида сохта шуд.
 */
import { UNIVERSITY_NAME, fmtDate } from "@/lib/documentDesign";
import { ORDER_TYPE_META } from "@/pages/rector/orders/shared";
import { useEnumLabels } from "@/lib/enums";
import type { TranscriptData, TranscriptRow } from "./useTranscriptData";
import { fullName } from "./useTranscriptData";
import { ShieldAlert } from "lucide-react";

const STATUS_TONE: Record<string, { bg: string; color: string; label: string }> = {
  active:         { bg: "hsl(160 84% 39% / 0.12)", color: "hsl(160 84% 30%)", label: "Фаъол" },
  academic_leave: { bg: "hsl(38 92% 50% / 0.12)",  color: "hsl(38 92% 40%)",  label: "Таътили академӣ" },
  expelled:       { bg: "hsl(0 84% 60% / 0.12)",   color: "hsl(0 84% 48%)",   label: "Хориҷ шуда" },
  graduated:      { bg: "hsl(243 75% 59% / 0.12)", color: "hsl(243 70% 50%)", label: "Хатмкарда" },
  transferred:    { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)", label: "Гузарондашуда" },
  applicant:      { bg: "hsl(var(--muted))",       color: "hsl(var(--muted-foreground))", label: "Довталаб" },
};
const LETTER_TONE: Record<string, { bg: string; color: string }> = {
  A: { bg: "hsl(160 84% 39% / 0.12)", color: "hsl(160 84% 30%)" },
  B: { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
  C: { bg: "hsl(38 92% 50% / 0.12)",  color: "hsl(38 92% 40%)"  },
  D: { bg: "hsl(30 92% 50% / 0.12)",  color: "hsl(30 92% 40%)"  },
  F: { bg: "hsl(0 84% 60% / 0.12)",   color: "hsl(0 84% 48%)"   },
};
const EXAM_TYPE_LABEL: Record<string, string> = { exam: "Имтиҳон", differentiated_credit: "Ҳисоби дифференсиалӣ", credit: "Ҳисоб", coursework: "Кори курсӣ" };
const EDU_LEVEL_LABEL: Record<string, string> = { bachelor: "Бакалавр", specialist: "Мутахассис", master: "Магистр", phd: "Докторантура (PhD)" };
const SOCIAL_CATEGORY_LABEL: Record<string, string> = { half_orphan: "Ятими нопурра", orphan: "Ятим", disabled: "Маъюб" };

function RowStatusBadge({ row }: { row: TranscriptRow }) {
  if (row.isNb) return <span className="inline-block text-[9.5px] font-bold px-2 py-0.5 rounded-md" style={{ background: "hsl(0 84% 60% / 0.12)", color: "hsl(0 84% 48%)" }}>Н/Б</span>;
  if (row.isPassed === false) return <span className="inline-block text-[9.5px] font-bold px-2 py-0.5 rounded-md" style={{ background: "hsl(0 84% 60% / 0.12)", color: "hsl(0 84% 48%)" }}>Қарз</span>;
  if (row.final == null) return <span className="inline-block text-[9.5px] font-bold px-2 py-0.5 rounded-md" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>Дар раванд</span>;
  if (row.retakes.length > 0) return <span className="inline-block text-[9.5px] font-bold px-2 py-0.5 rounded-md" style={{ background: "hsl(38 92% 50% / 0.12)", color: "hsl(38 92% 40%)" }}>Такрорӣ</span>;
  return <span className="inline-block text-[9.5px] font-bold px-2 py-0.5 rounded-md" style={{ background: "hsl(160 84% 39% / 0.12)", color: "hsl(160 84% 30%)" }}>Гузашт</span>;
}

export function TranscriptDocument({ data, qrDataUrl }: { data: TranscriptData; qrDataUrl?: string | null }) {
  const { student } = data;
  const { studyForm, fundingType } = useEnumLabels();
  const statusTone = STATUS_TONE[student.status] ?? STATUS_TONE.active;
  const name = fullName(student.profile);

  return (
    <div className="relative" style={{ background: "white", color: "#111", minHeight: 900, padding: "48px 48px 64px" }} id="transcript-document">
      {/* ── Header ── */}
      <div className="flex items-center gap-3 pb-4" style={{ borderBottom: "2px solid #1a1a1a" }}>
        <img src="/logoUMS.jpg" alt="" className="h-11 w-11 rounded flex-shrink-0 object-cover" onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
        <div className="flex-1">
          <p className="text-[15px] font-black" style={{ color: "#111" }}>{UNIVERSITY_NAME}</p>
          <p className="text-[10.5px]" style={{ color: "#666" }}>Донишгоҳи давлатӣ · Ҳуҷҷати расмии академӣ</p>
        </div>
        {qrDataUrl && <img src={qrDataUrl} alt="QR" className="h-14 w-14" />}
      </div>
      <div className="text-center pt-7 pb-1">
        <h1 className="text-[22px] font-black tracking-[0.12em]" style={{ color: "#111" }}>ТРАНСКРИПТИ АКАДЕМӢ</h1>
        <p className="text-[10.5px] mt-1" style={{ color: "#777" }}>Official Academic Transcript · № {student.student_id_number}</p>
      </div>

      {/* ── Донишҷӯ ── */}
      <div className="flex items-start gap-5 mt-6 p-5 rounded-xl" style={{ background: "#f7f7f9" }}>
        <div className="h-20 w-20 rounded-xl flex-shrink-0 overflow-hidden flex items-center justify-center" style={{ background: "#e5e7eb" }}>
          {student.profile?.avatar_url
            ? <img src={student.profile.avatar_url} alt="" className="h-full w-full object-cover" />
            : <span className="text-[22px] font-black" style={{ color: "#9ca3af" }}>{(student.profile?.last_name?.[0] ?? "?").toUpperCase()}</span>}
        </div>
        <div className="flex-1 grid grid-cols-2 gap-x-6 gap-y-2">
          <div className="col-span-2">
            <p className="text-[17px] font-black" style={{ color: "#111" }}>{name}</p>
            <p className="text-[11px] font-mono mt-0.5" style={{ color: "#666" }}>ID: {student.student_id_number}</p>
          </div>
          {[
            ["Факултет", student.faculty?.name_tg ?? "—"],
            ["Кафедра", student.department?.name_tg ?? "—"],
            ["Гурӯҳ", student.group?.name ?? "—"],
            ["Курс", `Курси ${student.course}`],
            ["Шакли таҳсил", studyForm(student.study_form as never)],
            ["Шакли маблағгузорӣ", fundingType(student.funding_type as never)],
            ["Дараҷаи таҳсил", EDU_LEVEL_LABEL[student.education_level] ?? student.education_level],
            ["Ихтисос", student.specialty ?? "—"],
            ["Соли қабул", String(student.admission_year)],
            ["Соли хатм", student.graduation_year ? String(student.graduation_year) : "—"],
            ["Шаҳрвандӣ", student.citizenship ?? "—"],
            ["Санаи таваллуд", fmtDate(student.birth_date)],
          ].map(([label, value]) => (
            <div key={label}><p className="text-[9px]" style={{ color: "#999" }}>{label}</p><p className="text-[11.5px] font-bold mt-0.5" style={{ color: "#222" }}>{value}</p></div>
          ))}
          {student.social_category !== "none" && (
            <div><p className="text-[9px]" style={{ color: "#999" }}>Категорияи иҷтимоӣ</p><p className="text-[11.5px] font-bold mt-0.5" style={{ color: "#222" }}>{SOCIAL_CATEGORY_LABEL[student.social_category] ?? student.social_category}</p></div>
          )}
        </div>
        <span className="flex-shrink-0 text-[10.5px] font-bold px-3 py-1.5 rounded-full" style={{ background: statusTone.bg, color: statusTone.color }}>{statusTone.label}</span>
      </div>

      {/* ── KPI ── */}
      <div className="grid grid-cols-5 gap-3 mt-5">
        {[
          ["Баҳои миёнаи вазнидор", data.cumulativeGpa != null ? `${data.cumulativeGpa} / 5` : "—"],
          ["Кредитҳои гирифташуда", `${data.cumulativeCreditsEarned}`],
          ["Кредитҳои азхудшуда", `${data.cumulativeCreditsAttempted}`],
          ["Семестрҳо", `${data.semesters.length}`],
          ["Қарзи академӣ", `${data.debtRows.length}`],
        ].map(([label, value]) => (
          <div key={label} className="text-center p-3 rounded-lg" style={{ background: "#f7f7f9" }}>
            <p className="text-[15px] font-black" style={{ color: "#111" }}>{value}</p>
            <p className="text-[8.5px] mt-1 leading-tight" style={{ color: "#888" }}>{label}</p>
          </div>
        ))}
      </div>

      {/* ── Семестрҳо ── */}
      {data.semesters.length === 0 ? (
        <p className="text-center py-14 text-[12px]" style={{ color: "#999" }}>Барои ин донишҷӯ натиҷаи ниҳоӣ сабт нашудааст</p>
      ) : data.semesters.map(sg => (
        <div key={sg.semesterId} className="mt-7 break-inside-avoid">
          <div className="flex items-center justify-between mb-2 pb-1.5" style={{ borderBottom: "1.5px solid #ddd" }}>
            <p className="text-[12.5px] font-black uppercase tracking-wide" style={{ color: "#111" }}>
              Семестри {sg.ordinal} · {sg.type === "autumn" ? "Тирамоҳ" : sg.type === "spring" ? "Баҳор" : "Тобистон"} {sg.academicYearName}
            </p>
            <p className="text-[10.5px] font-bold" style={{ color: "#555" }}>
              Миёна: {sg.semesterAvg != null ? `${sg.semesterAvg} / 5` : "—"} · Кредит: {sg.creditsEarned}/{sg.semesterCredits}
            </p>
          </div>
          <table className="w-full" style={{ fontSize: 11 }}>
            <thead>
              <tr style={{ background: "#f0f0f3" }}>
                {["Фан", "Кредит", "Намуд", "Р1", "Р2", "Имтиҳон", "Ниҳоӣ", "Ҳарф", "5-хола", "Тавсиф", "Ҳолат"].map(h => (
                  <th key={h} className="text-left font-bold px-2 py-1.5" style={{ color: "#555", fontSize: 9 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sg.rows.map(row => {
                const lt = row.letter ? LETTER_TONE[row.letter] : null;
                return (
                  <tr key={row.subjectId} style={{ borderBottom: "1px solid #eee" }}>
                    <td className="px-2 py-1.5">
                      <p className="font-bold" style={{ color: "#111" }}>{row.subjectName}</p>
                      <p className="font-mono" style={{ color: "#999", fontSize: 9 }}>{row.subjectCode}</p>
                    </td>
                    <td className="px-2 py-1.5" style={{ color: "#333" }}>{row.credits ?? "—"}</td>
                    <td className="px-2 py-1.5" style={{ color: "#666", fontSize: 9.5 }}>{row.examType ? EXAM_TYPE_LABEL[row.examType] ?? row.examType : "—"}</td>
                    <td className="px-2 py-1.5 text-center" style={{ color: "#333" }}>{row.r1 ?? "—"}</td>
                    <td className="px-2 py-1.5 text-center" style={{ color: "#333" }}>{row.r2 ?? "—"}</td>
                    <td className="px-2 py-1.5 text-center" style={{ color: "#333" }}>{row.exam ?? "—"}</td>
                    <td className="px-2 py-1.5 text-center font-black" style={{ color: "#111" }}>{row.final?.toFixed(1) ?? "—"}</td>
                    <td className="px-2 py-1.5 text-center">
                      {row.letter ? <span className="font-black px-1.5 py-0.5 rounded" style={{ background: lt?.bg, color: lt?.color }}>{row.letter}</span> : "—"}
                    </td>
                    <td className="px-2 py-1.5 text-center font-bold" style={{ color: "#111" }}>{row.numeric ?? "—"}</td>
                    <td className="px-2 py-1.5" style={{ color: "#666", fontSize: 9.5 }}>{row.verbal ?? "—"}</td>
                    <td className="px-2 py-1.5"><RowStatusBadge row={row} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ))}

      {/* ── Қарзи академӣ ── */}
      {data.debtRows.length > 0 && (
        <div className="mt-7 p-4 rounded-xl break-inside-avoid" style={{ background: "#fdf1f1", border: "1px solid #f3caca" }}>
          <p className="text-[11px] font-black uppercase tracking-wide mb-2" style={{ color: "#b91c1c" }}>Қарзи академӣ ({data.debtRows.length})</p>
          {data.debtRows.map((d, i) => (
            <p key={i} className="text-[10.5px] mb-1" style={{ color: "#7f1d1d" }}>• {d.row.subjectName} ({d.semesterLabel}) — {d.row.isNb ? "роҳ дода нашуд (ғоибот)" : "натиҷаи гузаранда нест"}</p>
          ))}
        </div>
      )}

      {/* ── Бозсупориҳо ── */}
      {data.retakeRows.length > 0 && (
        <div className="mt-4 p-4 rounded-xl break-inside-avoid" style={{ background: "#fdf6e8", border: "1px solid #f0ddb0" }}>
          <p className="text-[11px] font-black uppercase tracking-wide mb-2" style={{ color: "#a1750a" }}>Имтиҳонҳои такрорӣ ({data.retakeRows.length})</p>
          {data.retakeRows.map((r, i) => (
            <p key={i} className="text-[10.5px] mb-1" style={{ color: "#78350f" }}>
              • {r.row.subjectName} ({r.semesterLabel}) — {r.row.retakes.map(rt => `${rt.session === "retake1" ? "Бозсупорӣ 1" : rt.session === "retake2" ? "Бозсупорӣ 2" : "Комиссия"}: ${rt.isAbsent ? "ғоиб" : rt.score ?? "—"}`).join(", ")}
            </p>
          ))}
        </div>
      )}

      {/* ── Ислоҳи баҳо (шаффофият) ── */}
      {data.correctionRows.length > 0 && (
        <div className="mt-4 p-4 rounded-xl break-inside-avoid" style={{ background: "#f5f5f7", border: "1px solid #e5e5e5" }}>
          <p className="text-[11px] font-black uppercase tracking-wide mb-2" style={{ color: "#555" }}>Баҳоҳои ислоҳшуда</p>
          {data.correctionRows.map((c, i) => (
            <p key={i} className="text-[10.5px] mb-1" style={{ color: "#444" }}>• {c.row.subjectName} ({c.semesterLabel}) — санаи охирини ислоҳ: {fmtDate(c.row.correctedAt)}</p>
          ))}
        </div>
      )}

      {/* ── Таърихи расмии тағйирот ── */}
      {data.orders.length > 0 && (
        <div className="mt-7 break-inside-avoid">
          <p className="text-[11px] font-black uppercase tracking-wide mb-2" style={{ color: "#111" }}>Таърихи расмии тағйирот</p>
          <div className="space-y-1.5">
            {data.orders.map(o => {
              const meta = ORDER_TYPE_META[o.order_type] ?? ORDER_TYPE_META.other;
              return (
                <div key={o.id} className="flex items-center gap-3 text-[10.5px]">
                  <span className="font-mono flex-shrink-0" style={{ color: "#999", width: 78 }}>{fmtDate(o.order_date)}</span>
                  <span className="font-bold px-1.5 py-0.5 rounded flex-shrink-0" style={{ background: meta.bg, color: meta.color }}>{meta.label}</span>
                  <span style={{ color: "#555" }}>{o.order_number ? `№ ${o.order_number}` : ""} {o.reason ?? ""}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Огоҳии мушоҳида ── */}
      <div className="no-print mt-8 flex items-start gap-2.5 p-3.5 rounded-xl" style={{ background: "#f5f5f7", border: "1px solid #e5e5e5" }}>
        <ShieldAlert className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: "#999" }} />
        <p className="text-[11px] leading-relaxed" style={{ color: "#777" }}>Ин транскрипт барои мушоҳидаи Ректор аст (read-only). Ҳуҷҷати расмии баровардашуда бо мӯҳр танҳо тавассути Раёсати корҳои таълимӣ содир карда мешавад.</p>
      </div>

      {/* ── Имзо + Муҳр ── */}
      <div className="flex items-end justify-between gap-6 mt-10 flex-wrap">
        <div>
          <div className="flex items-end gap-3">
            <span className="text-[11px]" style={{ color: "#333" }}>Роҳбари раёсати корҳои таълимӣ:</span>
            <span className="text-[11px] border-b border-dotted w-24" style={{ borderColor: "#999" }} />
          </div>
          <p className="text-[9.5px] mt-2" style={{ color: "#999" }}>Тавлид шуд: {new Date().toLocaleDateString("tg-TJ")} · Маркази назорати академии Ректор</p>
        </div>
        <div className="h-20 w-20 rounded-full flex items-center justify-center flex-shrink-0" style={{ border: "1.5px dashed #999" }}>
          <span className="text-[8px] text-center leading-tight" style={{ color: "#aaa" }}>ҶОИ<br />МУҲР</span>
        </div>
      </div>
      <div className="mt-8 pt-3 flex items-center justify-between text-[9px]" style={{ borderTop: "1px solid #e5e5e5", color: "#999" }}>
        <span>{UNIVERSITY_NAME} · Транскрипти академии расмӣ</span>
        <span>ID: {student.id}</span>
      </div>
    </div>
  );
}
