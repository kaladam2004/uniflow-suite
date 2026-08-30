import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { CheckCircle, XCircle, FileText, Download, Eye } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { logAudit } from "@/lib/auditLog";

interface CheckApprovalDialogProps {
  submission: any;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStatusChange?: () => void;
}

export function CheckApprovalDialog({ submission, open, onOpenChange, onStatusChange }: CheckApprovalDialogProps) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const db = supabase as any;
  const [reviewNotes, setReviewNotes] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");

  const approveCheck = useMutation({
    mutationFn: async () => {
      const { error } = await db
        .from("check_submissions")
        .update({
          status: "approved",
          reviewed_by: user!.id,
          reviewed_at: new Date().toISOString(),
          review_notes: reviewNotes.trim() || null,
        })
        .eq("id", submission.id);

      if (error) throw error;
      await logAudit({ action: "contract.check_approved", resource_type: "check_submissions", resource_id: submission.id, details: { review_notes: reviewNotes.trim() || null }, user_id: user?.id });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["check-submissions"] });
      qc.invalidateQueries({ queryKey: ["contracts"] });
      toast.success("Чек тасдиқ карда шуд");
      onOpenChange(false);
      onStatusChange?.();
      setReviewNotes("");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const rejectCheck = useMutation({
    mutationFn: async () => {
      if (!rejectionReason.trim()) throw new Error("Сабаби радро ворид кунед");

      const { error } = await db
        .from("check_submissions")
        .update({
          status: "rejected",
          reviewed_by: user!.id,
          reviewed_at: new Date().toISOString(),
          review_notes: rejectionReason.trim(),
        })
        .eq("id", submission.id);

      if (error) throw error;
      await logAudit({ action: "contract.check_rejected", resource_type: "check_submissions", resource_id: submission.id, details: { reason: rejectionReason.trim() }, user_id: user?.id });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["check-submissions"] });
      toast.success("Чек рад карда шуд");
      onOpenChange(false);
      onStatusChange?.();
      setRejectionReason("");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const downloadFile = async () => {
    try {
      const { data, error } = await supabase.storage
        .from('check-uploads')
        .download(submission.file_path);

      if (error) throw error;

      const url = URL.createObjectURL(data);
      const a = document.createElement('a');
      a.href = url;
      a.download = submission.file_name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error: any) {
      toast.error("Хатогӣ дар боргирӣ: " + error.message);
    }
  };

  const viewFile = () => {
    // 'check-uploads' is a private bucket, so getPublicUrl() never actually
    // serves the file — it must be opened via a short-lived signed URL.
    // The tab is opened synchronously (before the await) so browsers don't
    // block it as a popup; its location is set once the signed URL resolves.
    const win = window.open('', '_blank');
    if (!win) {
      toast.error("Браузер кушодани варақаи навро манъ кард. Иҷозати попапро фаъол кунед.");
      return;
    }
    supabase.storage
      .from('check-uploads')
      .createSignedUrl(submission.file_path, 300)
      .then(({ data, error }) => {
        if (error || !data?.signedUrl) {
          win.close();
          toast.error("Хатогӣ дар кушодани чек: " + (error?.message ?? "файл ёфт нашуд"));
          return;
        }
        win.location.href = data.signedUrl;
      })
      .catch((error: any) => {
        win.close();
        toast.error("Хатогӣ дар кушодани чек: " + error.message);
      });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'submitted':
        return <Badge variant="secondary">Фиристода шудааст</Badge>;
      case 'under_review':
        return <Badge variant="outline">Дар баррасӣ</Badge>;
      case 'approved':
        return <Badge variant="default" className="bg-green-500">Тасдиқ шудааст</Badge>;
      case 'rejected':
        return <Badge variant="destructive">Рад шудааст</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  if (!submission) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Баррасии чеки пардохт
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Student and Contract Info */}
          <div className="grid grid-cols-2 gap-4 p-4 rounded-lg bg-muted/50">
            <div>
              <p className="text-sm text-muted-foreground">Донишҷӯ</p>
              <p className="font-semibold">
                {submission.student?.profile?.last_name} {submission.student?.profile?.first_name}
              </p>
              <p className="text-sm text-muted-foreground">
                ID: {submission.student?.student_id_number}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Ҳолати чек</p>
              {getStatusBadge(submission.status)}
              <p className="text-sm text-muted-foreground mt-1">
                Фиристода шудааст: {new Date(submission.created_at).toLocaleDateString('tg-TJ')}
              </p>
            </div>
          </div>

          {/* Check Details */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Маблағ</Label>
              <p className="text-lg font-mono font-semibold">
                {submission.amount} {submission.currency}
              </p>
            </div>
            <div className="space-y-2">
              <Label>Рақами чек</Label>
              <p className="font-mono">{submission.check_number || 'Номаълум'}</p>
            </div>
            <div className="space-y-2">
              <Label>Номи бонк</Label>
              <p>{submission.bank_name || 'Номаълум'}</p>
            </div>
            <div className="space-y-2">
              <Label>Санаи чек</Label>
              <p>{submission.check_date ? new Date(submission.check_date).toLocaleDateString('tg-TJ') : 'Номаълум'}</p>
            </div>
          </div>

          {/* File Actions */}
          <div className="flex items-center gap-2 p-4 border rounded-lg">
            <FileText className="h-4 w-4" />
            <span className="flex-1 text-sm">{submission.file_name}</span>
            <span className="text-xs text-muted-foreground">
              ({(submission.file_size / 1024 / 1024).toFixed(2)} MB)
            </span>
            <Button variant="outline" size="sm" onClick={viewFile}>
              <Eye className="h-4 w-4 mr-1" />
              Дидан
            </Button>
            <Button variant="outline" size="sm" onClick={downloadFile}>
              <Download className="h-4 w-4 mr-1" />
              Боргирӣ
            </Button>
          </div>

          {/* Review Actions */}
          {submission.status === 'submitted' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Изоҳоти баррасӣ (ихтиёрӣ)</Label>
                <Textarea
                  placeholder="Изоҳоти худро ворид кунед..."
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                />
              </div>

              <div className="flex gap-2">
                <Button
                  onClick={() => approveCheck.mutate()}
                  disabled={approveCheck.isPending}
                  className="flex-1 bg-green-600 hover:bg-green-700"
                >
                  <CheckCircle className="h-4 w-4 mr-2" />
                  {approveCheck.isPending ? "Тасдиқ шуда истодааст..." : "Тасдиқ кардан"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    const reason = prompt("Сабаби радро ворид кунед:");
                    if (reason?.trim()) {
                      setRejectionReason(reason);
                      rejectCheck.mutate();
                    }
                  }}
                  disabled={rejectCheck.isPending}
                  className="flex-1 border-red-200 text-red-600 hover:bg-red-50"
                >
                  <XCircle className="h-4 w-4 mr-2" />
                  {rejectCheck.isPending ? "Рад шуда истодааст..." : "Рад кардан"}
                </Button>
              </div>
            </div>
          )}

          {/* Review History */}
          {submission.status !== 'submitted' && (
            <div className="space-y-2">
              <Label>Маълумоти баррасӣ</Label>
              <div className="p-3 rounded-lg bg-muted/50">
                <p className="text-sm">
                  <span className="font-medium">Баррасӣ карда шуд:</span>{' '}
                  {new Date(submission.reviewed_at).toLocaleDateString('tg-TJ')}
                </p>
                {submission.review_notes && (
                  <p className="text-sm mt-1">
                    <span className="font-medium">Изоҳ:</span> {submission.review_notes}
                  </p>
                )}
                {submission.rejection_reason && (
                  <p className="text-sm mt-1 text-red-600">
                    <span className="font-medium">Сабаби рад:</span> {submission.rejection_reason}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Пӯшидан
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}