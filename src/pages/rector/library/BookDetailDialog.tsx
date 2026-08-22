import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FileText, Download, ExternalLink, Users2 } from "lucide-react";

const PRIMARY = "hsl(243 75% 59%)";

export interface BookDetailReader { name: string; downloadedAt: string }

export interface BookDetailContent {
  title: string;
  author: string | null;
  fileUrl: string | null;
  meta: { label: string; value: React.ReactNode }[];
  readers?: BookDetailReader[];
}

function isPdfUrl(url: string) {
  return url.toLowerCase().includes(".pdf") || url.toLowerCase().includes("application/pdf");
}

export default function BookDetailDialog({ open, onOpenChange, content }: { open: boolean; onOpenChange: (o: boolean) => void; content: BookDetailContent | null }) {
  if (!content) return null;
  const canPreview = content.fileUrl && isPdfUrl(content.fileUrl);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><FileText className="h-4 w-4" style={{ color: PRIMARY }} />{content.title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {content.author && <p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{content.author}</p>}

          <div className="flex flex-wrap gap-2">
            {content.meta.map((m, i) => (
              <span key={i} className="text-[10.5px] font-semibold px-2.5 py-1 rounded-lg" style={{ background: "hsl(var(--muted)/0.8)", color: "hsl(var(--muted-foreground))" }}>
                {m.label}: {m.value}
              </span>
            ))}
          </div>

          {content.fileUrl ? (
            canPreview ? (
              <div className="rounded-lg overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
                <div className="flex items-center gap-2 px-4 py-2.5 text-[11.5px] font-semibold" style={{ background: PRIMARY + "14", color: PRIMARY }}>
                  <FileText className="h-3.5 w-3.5" />Пешнамоиши PDF
                </div>
                <iframe src={content.fileUrl} title={content.title} className="w-full" style={{ height: "600px", border: "none", background: "white" }} />
              </div>
            ) : (
              <a href={content.fileUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 px-4 py-3 rounded-lg text-[12.5px] font-semibold" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", color: PRIMARY }}>
                <ExternalLink className="h-4 w-4" />Кушодан дар варақаи нав / Боргирӣ
                <span className="ml-auto text-[10.5px] font-normal" style={{ color: "hsl(var(--muted-foreground))" }}>Пешнамоиши дохилӣ танҳо барои PDF дастрас аст</span>
              </a>
            )
          ) : (
            <p className="text-[12px] italic" style={{ color: "hsl(var(--muted-foreground))" }}>Файл замима нашудааст</p>
          )}

          {content.readers && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Users2 className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                <p className="text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Хонандагон ({content.readers.length})</p>
              </div>
              {content.readers.length === 0 ? (
                <p className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳанӯз зеркашӣ нашудааст</p>
              ) : (
                <div className="max-h-40 overflow-y-auto space-y-1">
                  {content.readers.map((r, i) => (
                    <div key={i} className="flex items-center gap-2 px-3 py-1.5 rounded-lg" style={{ background: "hsl(var(--background))" }}>
                      <Download className="h-3 w-3 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                      <span className="text-[11.5px] flex-1 truncate" style={{ color: "hsl(var(--foreground))" }}>{r.name}</span>
                      <span className="text-[10px] flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>{new Date(r.downloadedAt).toLocaleDateString("tg-TJ")}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
