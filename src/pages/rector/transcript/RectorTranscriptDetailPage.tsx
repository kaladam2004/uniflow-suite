/**
 * RectorTranscriptDetailPage — /rector/transcript/:studentId. Ҳуҷҷати
 * пурраи транскрипти академии як донишҷӯ (на card, на modal — саҳифаи
 * алоҳида). Танҳо мушоҳида: чоп ва PDF, ҳеҷ амали навишт нест.
 */
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ChevronRight, Printer, Download, RefreshCw } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useStudentTranscript } from "./useTranscriptData";
import { TranscriptDocument } from "./TranscriptDocument";
import { exportTranscriptPdf } from "@/lib/exportTranscriptPdf";

const PRIMARY = "hsl(243 75% 59%)";

export default function RectorTranscriptDetailPage() {
  const { studentId } = useParams<{ studentId: string }>();
  const navigate = useNavigate();
  const { data: transcript, isLoading } = useStudentTranscript(studentId ?? null);
  const [pdfBusy, setPdfBusy] = useState(false);

  const handleExportPdf = async () => {
    if (!transcript) return;
    setPdfBusy(true);
    try { await exportTranscriptPdf(transcript); } finally { setPdfBusy(false); }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto animate-in fade-in duration-500">
      <div className="no-print flex items-center justify-between mb-4">
        <button onClick={() => navigate("/rector/transcript")} className="flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: PRIMARY }}>
          <ChevronRight className="h-3.5 w-3.5 rotate-180" />Бозгашт ба рӯйхат
        </button>
        <div className="flex items-center gap-2">
          <button onClick={() => window.print()} disabled={!transcript} className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-[12px] font-semibold disabled:opacity-50" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}>
            <Printer className="h-3.5 w-3.5" />Чоп
          </button>
          <button onClick={handleExportPdf} disabled={!transcript || pdfBusy} className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-[12px] font-semibold disabled:opacity-50" style={{ background: PRIMARY, color: "white" }}>
            <Download className="h-3.5 w-3.5" />{pdfBusy ? "Тайёр карда истодааст..." : "PDF"}
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-40 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      ) : !transcript ? (
        <div className="rounded-2xl py-24 flex flex-col items-center gap-3 text-center" style={{ border: "1.5px dashed hsl(var(--border))" }}>
          <RefreshCw className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Донишҷӯ ёфт нашуд</p>
        </div>
      ) : (
        <div className="rounded-2xl overflow-hidden shadow-xl">
          <TranscriptDocument data={transcript} />
        </div>
      )}
    </div>
  );
}
