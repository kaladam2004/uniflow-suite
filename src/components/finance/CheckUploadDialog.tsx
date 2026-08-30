import { useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Upload, FileText, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { logAudit } from "@/lib/auditLog";

interface CheckUploadDialogProps {
  contract: any;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CheckUploadDialog({ contract, open, onOpenChange }: CheckUploadDialogProps) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const db = supabase as any;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    amount: "",
    checkNumber: "",
    bankName: "",
    checkDate: "",
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const submitCheck = useMutation({
    mutationFn: async () => {
      if (!selectedFile) throw new Error("Файлро интихоб кунед");
      if (!form.amount || Number(form.amount) <= 0) throw new Error("Маблағи нодуруст");
      if (!form.checkNumber.trim()) throw new Error("Рақами чекро ворид кунед");

      setUploading(true);

      try {
        // Upload file to Supabase Storage.
        // NOTE: the path passed to .upload() is relative to the bucket root —
        // .from('check-uploads') already scopes to that bucket, so it must NOT
        // be prefixed with the bucket name again. A leading 'check-uploads/'
        // here used to shift the storage RLS ownership check
        // (auth.uid() = (storage.foldername(name))[1]) onto the literal
        // string "check-uploads" instead of the uploader's own id, which
        // silently broke every owner-based SELECT/UPDATE/DELETE on the file.
        const fileExt = selectedFile.name.split('.').pop();
        const filePath = `${user!.id}/${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('check-uploads')
          .upload(filePath, selectedFile);

        if (uploadError) throw uploadError;

        // Create check submission record
        const { error: dbError } = await db.from("check_submissions").insert({
          contract_id: contract.id,
          student_id: contract.student_id,
          submitted_by: user!.id,
          amount: Number(form.amount),
          check_number: form.checkNumber.trim(),
          bank_name: form.bankName.trim() || null,
          check_date: form.checkDate || null,
          file_path: filePath,
          file_name: selectedFile.name,
          file_size: selectedFile.size,
          mime_type: selectedFile.type,
        });

        if (dbError) throw dbError;
        await logAudit({ action: "contract.check_uploaded", resource_type: "check_submissions", resource_id: contract.id, details: { amount: Number(form.amount), check_number: form.checkNumber.trim() }, user_id: user?.id });
      } finally {
        setUploading(false);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["contracts"] });
      qc.invalidateQueries({ queryKey: ["check-submissions"] });
      toast.success("Чек бомуваффақият фиристода шуд");
      onOpenChange(false);
      resetForm();
    },
    onError: (e: any) => toast.error(e.message),
  });

  const resetForm = () => {
    setForm({ amount: "", checkNumber: "", bankName: "", checkDate: "" });
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validate file type
      const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'];
      if (!allowedTypes.includes(file.type)) {
        toast.error("Фақат файлҳои тасвирӣ ва PDF иҷозат дода мешаванд");
        return;
      }

      // Validate file size (10MB max)
      if (file.size > 10 * 1024 * 1024) {
        toast.error("Андозаи файл набояд аз 10MB зиёд бошад");
        return;
      }

      setSelectedFile(file);
    }
  };

  const removeFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Фиристодани чек барои пардохт
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="p-3 rounded-lg bg-muted/50 border text-sm flex justify-between items-center">
            <div>
              <p className="text-muted-foreground">Донишҷӯ</p>
              <p className="font-semibold">{contract?.student?.profile?.last_name} {contract?.student?.profile?.first_name}</p>
            </div>
            <div className="text-right">
              <p className="text-muted-foreground">Қарз</p>
              <p className="font-mono text-destructive">{contract?.balance_amount} {contract?.currency}</p>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Маблағ *</Label>
            <Input
              type="number"
              placeholder="0.00"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label>Рақами чек *</Label>
            <Input
              placeholder="CHK-12345"
              value={form.checkNumber}
              onChange={(e) => setForm({ ...form, checkNumber: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label>Номи бонк</Label>
            <Input
              placeholder="Бонки миллӣ"
              value={form.bankName}
              onChange={(e) => setForm({ ...form, bankName: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label>Санаи чек</Label>
            <Input
              type="date"
              value={form.checkDate}
              onChange={(e) => setForm({ ...form, checkDate: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label>Файли чек *</Label>
            <div className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-4">
              {selectedFile ? (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    <span className="text-sm font-medium">{selectedFile.name}</span>
                    <span className="text-xs text-muted-foreground">
                      ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                    </span>
                  </div>
                  <Button variant="ghost" size="sm" onClick={removeFile}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <div className="text-center">
                  <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground mb-2">
                    Файли чекро интихоб кунед (JPEG, PNG, PDF)
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Интихоб кардан
                  </Button>
                </div>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf"
              onChange={handleFileSelect}
              className="hidden"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Бекор кардан</Button>
          <Button
            onClick={() => submitCheck.mutate()}
            disabled={submitCheck.isPending || uploading || !selectedFile}
          >
            {submitCheck.isPending || uploading ? "Фиристодан..." : "Фиристодан"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}