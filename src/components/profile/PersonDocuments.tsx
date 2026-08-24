import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FileText, Upload, Trash2, Download, Loader2, FileArchive, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/confirmDialog";

interface PersonDocument {
  id: string;
  title: string;
  file_url: string;
  file_type: string | null;
  file_size: number | null;
  created_at: string;
}

function fmtSize(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Тарконаи ҳуҷҷатҳо — барои профили устод ва донишҷӯ якхела истифода мешавад.
 *  Танзими дастрасӣ пурра дар RLS (jадвал ва storage bucket) сурат мегирад —
 *  canEdit танҳо UI-и боркуниро пинҳон мекунад, на сарчашмаи ҳақиқии ҳимоя. */
export function PersonDocuments({ userId, canEdit }: { userId: string; canEdit: boolean }) {
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<PersonDocument | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const { data: docs = [], isLoading, isError } = useQuery({
    queryKey: ["person-documents", userId],
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("person_documents").select("*").eq("user_id", userId).order("created_at", { ascending: false });
      if (error) throw error;
      return data as PersonDocument[];
    },
    enabled: !!userId,
    retry: false,
  });

  const handleUpload = async (file: File) => {
    if (file.size > 10 * 1024 * 1024) { toast.error("Ҳаҷми файл набояд аз 10 MB зиёд бошад"); return; }
    setUploading(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `${userId}/${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("person-documents").upload(path, file);
      if (upErr) throw upErr;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error: dbErr } = await (supabase as any).from("person_documents").insert({
        user_id: userId, title: file.name, file_url: path, file_type: file.type, file_size: file.size,
      });
      if (dbErr) throw dbErr;
      qc.invalidateQueries({ queryKey: ["person-documents", userId] });
      toast.success("Ҳуҷҷат бор карда шуд");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Хатои боркунӣ");
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (doc: PersonDocument) => {
    const { data, error } = await supabase.storage.from("person-documents").createSignedUrl(doc.file_url, 60);
    if (error || !data) { toast.error("Хато ҳангоми кушодани ҳуҷҷат"); return; }
    window.open(data.signedUrl, "_blank");
  };

  const isPreviewable = (fileType: string | null) =>
    !!fileType && (fileType.startsWith("image/") || fileType === "application/pdf");

  const handlePreview = async (doc: PersonDocument) => {
    if (!isPreviewable(doc.file_type)) { handleDownload(doc); return; }
    setPreviewDoc(doc);
    setPreviewLoading(true);
    const { data, error } = await supabase.storage.from("person-documents").createSignedUrl(doc.file_url, 300);
    setPreviewLoading(false);
    if (error || !data) { toast.error("Хато ҳангоми кушодани ҳуҷҷат"); setPreviewDoc(null); return; }
    setPreviewUrl(data.signedUrl);
  };

  const closePreview = () => { setPreviewDoc(null); setPreviewUrl(null); };

  const handleDelete = async (doc: PersonDocument) => {
    if (!(await confirmDialog(`«${doc.title}»-ро нест кунам?`))) return;
    try {
      await supabase.storage.from("person-documents").remove([doc.file_url]);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase as any).from("person_documents").delete().eq("id", doc.id);
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["person-documents", userId] });
      toast.success("Ҳуҷҷат нест карда шуд");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Хато");
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="h-5 w-5 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} />
      </div>
    );
  }

  if (isError) {
    return <p className="text-sm italic py-4 text-center" style={{ color: "hsl(var(--muted-foreground))" }}>Тарконаи ҳуҷҷатҳо дастрас нест</p>;
  }

  return (
    <div className="space-y-3">
      {canEdit && (
        <>
          <Button size="sm" variant="outline" disabled={uploading} onClick={() => fileInputRef.current?.click()} className="gap-1.5">
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            Боркунии ҳуҷҷат
          </Button>
          <input ref={fileInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.ppt,.pptx" className="hidden"
            onChange={e => { const f = e.target.files?.[0]; if (f) handleUpload(f); e.target.value = ""; }} />
        </>
      )}

      {docs.length === 0 ? (
        <p className="text-sm italic py-4 text-center" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳуҷҷате бор карда нашудааст</p>
      ) : (
        <div className="space-y-2">
          {docs.map(doc => (
            <div key={doc.id} className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
              <button onClick={() => handlePreview(doc)} className="flex items-center gap-3 flex-1 min-w-0 text-left">
                <div className="h-9 w-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "hsl(var(--card))" }}>
                  {doc.file_type?.includes("pdf") ? <FileArchive className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} /> : <FileText className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate hover:underline" style={{ color: "hsl(var(--foreground))" }}>{doc.title}</p>
                  <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
                    {new Date(doc.created_at).toLocaleDateString("tg-TJ")}{doc.file_size ? ` · ${fmtSize(doc.file_size)}` : ""}
                  </p>
                </div>
              </button>
              <button onClick={() => handleDownload(doc)} className="p-1.5 rounded-lg hover:bg-[hsl(var(--accent))] transition-colors flex-shrink-0" title="Гирифтан">
                <Download className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
              </button>
              {canEdit && (
                <button onClick={() => handleDelete(doc)} className="p-1.5 rounded-lg hover:bg-[hsl(0_84%_60%/0.1)] transition-colors flex-shrink-0" title="Нест кардан">
                  <Trash2 className="h-4 w-4" style={{ color: "hsl(0 84% 60%)" }} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <Dialog open={!!previewDoc} onOpenChange={(open) => { if (!open) closePreview(); }}>
        <DialogContent className="sm:max-w-3xl p-0 overflow-hidden">
          <DialogHeader className="px-5 pt-5 pb-3">
            <DialogTitle className="text-[14px] flex items-center gap-2 pr-8">
              <FileText className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
              <span className="truncate">{previewDoc?.title}</span>
            </DialogTitle>
          </DialogHeader>
          <div className="px-5 pb-5">
            {previewLoading ? (
              <div className="flex justify-center py-16">
                <Loader2 className="h-6 w-6 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} />
              </div>
            ) : previewUrl && previewDoc?.file_type === "application/pdf" ? (
              <iframe src={previewUrl} title={previewDoc.title} className="w-full h-[75vh] rounded-lg" style={{ border: "1px solid hsl(var(--border))" }} />
            ) : previewUrl ? (
              <img src={previewUrl} alt={previewDoc?.title} className="max-w-full max-h-[75vh] mx-auto rounded-lg object-contain" />
            ) : null}
            {previewUrl && (
              <div className="pt-3 flex justify-end">
                <a href={previewUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold hover:underline" style={{ color: "hsl(var(--primary))" }}>
                  <ExternalLink className="h-3.5 w-3.5" />Кушодан дар варақаи нав
                </a>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
