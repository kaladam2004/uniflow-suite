/**
 * RectorTranscriptComparePage — /rector/transcript/compare?ids=a,b,c.
 * Муқоисаи иҷрокунии академии якчанд донишҷӯ дар як ҷадвал.
 */
import { useNavigate, useSearchParams } from "react-router-dom";
import { ChevronRight, GitCompare, ExternalLink } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useStudentTranscript, fullName } from "./useTranscriptData";

const PRIMARY = "hsl(243 75% 59%)";

export default function RectorTranscriptComparePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const ids = (searchParams.get("ids") ?? "").split(",").filter(Boolean);

  return (
    <div className="p-6 max-w-6xl mx-auto animate-in fade-in duration-500">
      <div className="flex items-center justify-between mb-5">
        <div>
          <button onClick={() => navigate("/rector/transcript")} className="flex items-center gap-1.5 text-[12px] font-semibold mb-2" style={{ color: PRIMARY }}>
            <ChevronRight className="h-3.5 w-3.5 rotate-180" />Бозгашт ба рӯйхат
          </button>
          <h1 className="text-[20px] font-bold tracking-tight flex items-center gap-2.5" style={{ color: "hsl(var(--foreground))" }}>
            <GitCompare className="h-5 w-5" style={{ color: PRIMARY }} />Муқоисаи академии донишҷӯён
          </h1>
        </div>
      </div>

      {ids.length === 0 ? (
        <div className="rounded-2xl py-24 flex flex-col items-center gap-3 text-center" style={{ border: "1.5px dashed hsl(var(--border))" }}>
          <GitCompare className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Ягон донишҷӯ интихоб нашудааст</p>
        </div>
      ) : (
        <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ background: "hsl(var(--muted)/0.4)" }}>
                  {["Донишҷӯ", "Факултет · Гурӯҳ", "GPA (5-хола)", "Кредит гирифта/азхудшуда", "Семестрҳо", "Қарзи академӣ", "Бозсупорӣ", ""].map(h => (
                    <th key={h} className="text-[10.5px] font-semibold uppercase tracking-wide py-2.5 px-4 text-left" style={{ color: "hsl(var(--muted-foreground))" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ids.map(id => <CompareRow key={id} studentId={id} onOpen={() => navigate(`/rector/transcript/${id}`)} />)}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function CompareRow({ studentId, onOpen }: { studentId: string; onOpen: () => void }) {
  const { data, isLoading } = useStudentTranscript(studentId);
  if (isLoading || !data) {
    return <tr style={{ borderTop: "1px solid hsl(var(--border)/0.5)" }}><td colSpan={8} className="px-4 py-3"><Skeleton className="h-8 rounded-lg" /></td></tr>;
  }
  const { student } = data;
  return (
    <tr onClick={onOpen} className="cursor-pointer transition-colors hover:bg-[hsl(var(--accent)/0.3)]" style={{ borderTop: "1px solid hsl(var(--border)/0.5)" }}>
      <td className="px-4 py-3">
        <p className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{fullName(student.profile)}</p>
        <p className="text-[10.5px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>{student.student_id_number}</p>
      </td>
      <td className="px-4 py-3 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{student.faculty?.name_tg} · {student.group?.name}</td>
      <td className="px-4 py-3 text-[13px] font-black" style={{ color: PRIMARY }}>{data.cumulativeGpa ?? "—"}</td>
      <td className="px-4 py-3 text-[12px]" style={{ color: "hsl(var(--foreground))" }}>{data.cumulativeCreditsEarned} / {data.cumulativeCreditsAttempted}</td>
      <td className="px-4 py-3 text-[12px] text-center" style={{ color: "hsl(var(--foreground))" }}>{data.semesters.length}</td>
      <td className="px-4 py-3 text-[12px] text-center font-bold" style={{ color: data.debtRows.length > 0 ? "hsl(0 84% 48%)" : "hsl(160 84% 30%)" }}>{data.debtRows.length}</td>
      <td className="px-4 py-3 text-[12px] text-center" style={{ color: "hsl(var(--foreground))" }}>{data.retakeRows.length}</td>
      <td className="px-4 py-3"><ExternalLink className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} /></td>
    </tr>
  );
}
