import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BookOpen, Edit, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

export default function HodSubjectsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<any>(null);
  const [form, setForm] = useState({ name_tg: "", name_ru: "", code: "", credits: "4", subject_type: "mandatory" });

  const { data: headRole } = useQuery({
    queryKey: ["hod-role-subj", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("user_roles").select("department_id").eq("user_id", user!.id).eq("role", "head_of_department").is("revoked_at", null).maybeSingle();
      return data;
    },
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["hod-subjects-page", headRole?.department_id],
    enabled: !!headRole?.department_id,
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("*").eq("department_id", headRole!.department_id!).is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });

  const saveSubject = async () => {
    if (!form.name_tg) {
      toast.error("Номи фанро дохил кунед");
      return;
    }
    try {
      const payload = {
        department_id: headRole!.department_id,
        name_tg: form.name_tg,
        name_ru: form.name_ru || null,
        code: form.code || null,
        credits: parseInt(form.credits) || 0,
        subject_type: form.subject_type,
      };

      if (editingSubject) {
        const { error } = await supabase.from("subjects").update(payload as any).eq("id", editingSubject.id);
        if (error) throw error;
        toast.success("Фан навсозӣ шуд");
      } else {
        const { error } = await supabase.from("subjects").insert([payload] as any);
        if (error) throw error;
        toast.success("Фан илова шуд");
      }
      
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["hod-subjects-page"] });
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const handleEdit = (s: any) => {
    setEditingSubject(s);
    setForm({
      name_tg: s.name_tg || "",
      name_ru: s.name_ru || "",
      code: s.code || "",
      credits: s.credits ? s.credits.toString() : "4",
      subject_type: s.subject_type || "mandatory",
    });
    setOpen(true);
  };

  const handleAdd = () => {
    setEditingSubject(null);
    setForm({ name_tg: "", name_ru: "", code: "", credits: "4", subject_type: "mandatory" });
    setOpen(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold">Фанҳои кафедра</h2>
          <Badge variant="outline">{subjects.length}</Badge>
        </div>
        {headRole?.department_id && (
          <Button onClick={handleAdd} size="sm"><Plus className="h-4 w-4 mr-1" />Фанни нав</Button>
        )}
      </div>
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Код</TableHead>
              <TableHead>Номи фан (тоҷ.)</TableHead>
              <TableHead>Номи фан (рус.)</TableHead>
              <TableHead>Кредит</TableHead>
              <TableHead>Намуд</TableHead>
              <TableHead className="text-right">Амал</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {subjects.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center py-6 text-muted-foreground">Фан нест</TableCell></TableRow>
            ) : (subjects as any[]).map((s) => (
              <TableRow key={s.id}>
                <TableCell className="text-sm font-mono">{s.code ?? "—"}</TableCell>
                <TableCell className="font-medium text-sm">{s.name_tg}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{s.name_ru ?? "—"}</TableCell>
                <TableCell className="text-center text-sm">{s.credits ?? "—"}</TableCell>
                <TableCell className="text-sm">{s.subject_type ?? "—"}</TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="sm" onClick={() => handleEdit(s)}>
                    <Edit className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editingSubject ? "Таҳрири фан" : "Фанни нав"}</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label className="text-right text-xs">Код</Label>
              <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="col-span-3 text-sm h-8" placeholder="МАС: CS101" />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label className="text-right text-xs">Ном (тоҷ) *</Label>
              <Input value={form.name_tg} onChange={(e) => setForm({ ...form, name_tg: e.target.value })} className="col-span-3 text-sm h-8" />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label className="text-right text-xs">Ном (рус)</Label>
              <Input value={form.name_ru} onChange={(e) => setForm({ ...form, name_ru: e.target.value })} className="col-span-3 text-sm h-8" />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label className="text-right text-xs">Кредит</Label>
              <Input type="number" value={form.credits} onChange={(e) => setForm({ ...form, credits: e.target.value })} className="col-span-3 text-sm h-8" />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label className="text-right text-xs">Намуд</Label>
              <Select value={form.subject_type} onValueChange={(v) => setForm({ ...form, subject_type: v })}>
                <SelectTrigger className="col-span-3 h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="mandatory">Ҳатмӣ (Mandatory)</SelectItem>
                  <SelectItem value="elective">Интихобӣ (Elective)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Бекор</Button>
            <Button onClick={saveSubject}>Сабт</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
