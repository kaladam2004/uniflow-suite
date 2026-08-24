import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Camera, Loader2, Printer, Edit2, ArrowLeft, FileDown, Eye, ChevronDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { initials } from "@/lib/utils";

/** Hero-и пурраи экран барои 360° Profile Center — градиенти хоси худ,
 *  на банери профилҳои кӯҳна. gradientFrom/To фарқи Teacher/Student-ро
 *  дар як назар нишон медиҳад. */
export function ProfileHero({
  gradientFrom, gradientTo, avatarUrl, firstName, lastName, middleName,
  subtitle, badges, kpis, canEdit, canEditInfo, userId, onAvatarChange, onEditClick, onDownloadPdf, backTo,
}: {
  gradientFrom: string; gradientTo: string;
  avatarUrl?: string | null; firstName?: string | null; lastName?: string | null; middleName?: string | null;
  subtitle?: ReactNode; badges?: ReactNode; kpis: ReactNode;
  /** gates the avatar-photo upload button */
  canEdit: boolean;
  /** gates the "edit contact info" button — defaults to canEdit when omitted */
  canEditInfo?: boolean;
  userId?: string;
  onAvatarChange?: () => void; onEditClick?: () => void; onDownloadPdf?: () => Promise<void>; backTo?: string;
}) {
  const showEditInfo = canEditInfo ?? canEdit;
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);

  const handleUpload = async (file: File) => {
    if (!userId) return;
    if (!file.type.startsWith("image/")) return toast.error("Танҳо акс қабул мешавад");
    if (file.size > 2 * 1024 * 1024) return toast.error("Ҳаҷми акс набояд аз 2MB зиёд бошад");
    setUploading(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `${userId}/avatar.${ext}`;
      const { error: upErr } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
      if (upErr) throw upErr;
      const { data: { publicUrl } } = supabase.storage.from("avatars").getPublicUrl(path);
      const { error: dbErr } = await supabase.from("profiles").update({ avatar_url: publicUrl }).eq("user_id", userId);
      if (dbErr) throw dbErr;
      toast.success("Акс навсозӣ шуд");
      onAvatarChange?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Хато");
    } finally { setUploading(false); }
  };

  const handleDownloadPdf = async () => {
    if (!onDownloadPdf) return;
    setPdfBusy(true);
    try { await onDownloadPdf(); } catch (e) { toast.error(e instanceof Error ? e.message : "Хатои сохтани PDF"); }
    finally { setPdfBusy(false); }
  };

  return (
    <div className="relative overflow-hidden rounded-[32px] p-7 md:p-9" style={{ background: `linear-gradient(140deg, ${gradientFrom} 0%, ${gradientTo} 100%)` }}>
      <div className="absolute top-0 right-0 w-80 h-80 rounded-full opacity-20 blur-3xl pointer-events-none" style={{ background: `radial-gradient(circle, ${gradientTo}, transparent)` }} />

      <button onClick={() => (backTo ? navigate(backTo) : navigate(-1))}
        className="no-print relative z-10 flex items-center gap-1.5 mb-5 px-3 py-1.5 rounded-xl text-[11.5px] font-semibold text-white transition-colors"
        style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)" }}>
        <ArrowLeft className="h-3.5 w-3.5" />Бозгашт
      </button>

      <div className="relative z-10 flex flex-col xl:flex-row items-start xl:items-end justify-between gap-7">
        <div className="flex flex-col sm:flex-row items-start sm:items-end gap-5">
          <div className="relative flex-shrink-0">
            <Avatar className="h-28 w-28 rounded-[26px] border-4 shadow-2xl" style={{ borderColor: "rgba(255,255,255,0.2)" }}>
              <AvatarImage src={avatarUrl ?? undefined} className="object-cover" />
              <AvatarFallback className="text-3xl font-black text-white rounded-[22px]" style={{ background: "rgba(255,255,255,0.15)" }}>
                {initials(lastName, firstName)}
              </AvatarFallback>
            </Avatar>
            {canEdit && (
              <>
                <button onClick={() => fileRef.current?.click()} disabled={uploading}
                  className="no-print absolute -bottom-1.5 -right-1.5 h-8 w-8 rounded-full flex items-center justify-center shadow-lg disabled:opacity-50"
                  style={{ background: "white" }}>
                  {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-500" /> : <Camera className="h-3.5 w-3.5 text-slate-600" />}
                </button>
                <input ref={fileRef} type="file" accept="image/*" className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; if (f) handleUpload(f); e.target.value = ""; }} />
              </>
            )}
          </div>
          <div className="space-y-1.5 pb-1">
            <h1 className="text-[24px] md:text-[28px] font-black text-white leading-tight tracking-tight">
              {lastName} {firstName} {middleName}
            </h1>
            {subtitle && <div className="text-[13px]" style={{ color: "rgba(255,255,255,0.7)" }}>{subtitle}</div>}
            {badges && <div className="flex flex-wrap gap-1.5 pt-1">{badges}</div>}
          </div>
        </div>

        <div className="no-print flex flex-col gap-3 flex-shrink-0 w-full xl:w-auto">
          <div className="flex flex-wrap gap-2">{kpis}</div>
          <div className="flex items-center gap-2 justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button disabled={pdfBusy} className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-[11.5px] font-semibold text-white transition-colors disabled:opacity-60" style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.15)" }}>
                  {pdfBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5" />}Чоп<ChevronDown className="h-3 w-3" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52 rounded-xl p-1.5">
                <DropdownMenuItem className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2" onClick={() => window.print()}>
                  <Eye className="h-3.5 w-3.5" />Пешнамоиши чоп
                </DropdownMenuItem>
                <DropdownMenuItem className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2" onClick={handleDownloadPdf}>
                  <FileDown className="h-3.5 w-3.5" />Боргирии PDF
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            {showEditInfo && onEditClick && (
              <button onClick={onEditClick} className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-[11.5px] font-semibold text-white transition-colors" style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.15)" }}>
                <Edit2 className="h-3.5 w-3.5" />Таҳрир
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
