import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { ClipboardList, Plus, Search, Archive, FileText, GraduationCap } from "lucide-react";
import { toast } from "sonner";

const STUDENT_STATUS_LABELS: Record<string, string> = {
  applicant: "Довталаб", active: "Фаъол", academic_leave: "Таътили академӣ",
  expelled: "Ихроҷ", graduated: "Хатмкарда", transferred: "Кӯчонда шуд",
};

const ORDER_TYPE_LABELS: Record<string, string> = {
  admission: "Қабул", expulsion: "Ихроҷ", transfer: "Кӯчондан",
  academic_leave: "Таътил", graduation: "Хатм", reinstatement: "Барқарорсозӣ",
};
const ORDER_STATUS_VARIANTS: Record<string, "default"|"secondary"|"destructive"|"outline"> = {
  draft: "secondary", submitted: "outline", approved: "default", executed: "default", archived: "secondary",
};
const ORDER_STATUS_LABELS: Record<string, string> = {
  draft: "Пешнавис", submitted: "Ирсол шуд", approved: "Тасдиқ шуд", executed: "Иҷро шуд", archived: "Бойгонӣ",
};

export default function RegistrarPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [orderDialog, setOrderDialog] = useState(false);
  const [orderForm, setOrderForm] = useState({ student_id: "", type: "admission", order_number: "", order_date: "", reason: "", effective_date: "", notes: "" });

  const { data: students = [] } = useQuery({
    queryKey: ["registrar-students", search],
    queryFn: async () => {
      let q = supabase.from("students").select(`id, student_id_number, profile:profiles!students_profile_fkey(first_name, last_name), group:groups(name), faculty:faculties(name_tg), status`).is("deleted_at", null).order("created_at", { ascending: false }).limit(50);
      if (search) q = q.ilike("student_id_number", `%${search}%`);
      const { data } = await q;
      return data ?? [];
    },
  });

  const { data: orders = [] } = useQuery({
    queryKey: ["student-orders"],
    queryFn: async () => {
      const { data } = await supabase.from("student_orders").select(`*, student:students(student_id_number, profile:profiles!students_profile_fkey(first_name, last_name))`).is("deleted_at", null).order("created_at", { ascending: false }).limit(100);
      return data ?? [];
    },
  });

  const { data: archives = [] } = useQuery({
    queryKey: ["archive-records"],
    queryFn: async () => {
      const { data } = await supabase.from("archive_records").select(`*, student:students(student_id_number, profile:profiles!students_profile_fkey(first_name, last_name))`).order("archived_at", { ascending: false }).limit(50);
      return data ?? [];
    },
  });

  const createOrder = useMutation({
    mutationFn: async (v: typeof orderForm) => {
      const { type, ...rest } = v;
      const { error } = await supabase.from("student_orders").insert({
        ...rest,
        order_type: type as any,
        created_by: user!.id,
        order_date: v.order_date || null,
        effective_date: v.effective_date || null,
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["student-orders"] });
      setOrderDialog(false);
      toast.success("Буйруқ сохта шуд");
      setOrderForm({
        student_id: "",
        type: "admission",
        order_number: "",
        order_date: "",
        reason: "",
        effective_date: "",
        notes: "",
      });
    },
    onError: (e: any) => toast.error(`Хато: ${e.message}`),
  });


  const [selectedOrders, setSelectedOrders] = useState<string[]>([]);

  const bulkExecute = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("student_orders")
        .update({ status: "executed" as any })
        .in("id", selectedOrders);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["student-orders"] });
      setSelectedOrders([]);
      toast.success(`${selectedOrders.length} буйруқ иҷро шуд`);
    },
    onError: (e: any) => toast.error(`Хато: ${e.message}`),
  });

  const advanceOrder = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const update: any = { status };
      const { error } = await supabase.from("student_orders").update(update).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["student-orders"] });
      toast.success("Ҳолат навсозӣ шуд");
    },
    onError: (e: any) => toast.error(`Хато: ${e.message}`),
  });


  const statusLookup: Record<string, string> = { draft: "submitted", submitted: "approved", approved: "executed", executed: "archived" };

  const filteredStudents = (students as any[]).filter((s: any) => {
    const name = `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""} ${s.student_id_number ?? ""}`.toLowerCase();
    return !search || name.includes(search.toLowerCase());
  });

  return (
    <div className="space-y-6 max-w-7xl">
      <div className="flex items-center gap-3">
        <ClipboardList className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Регистратура</h1>
      </div>

      <Tabs defaultValue="students">
        <TabsList>
          <TabsTrigger value="students"><GraduationCap className="h-3.5 w-3.5 mr-1" />Донишҷӯён</TabsTrigger>
          <TabsTrigger value="orders"><FileText className="h-3.5 w-3.5 mr-1" />Буйруқҳо</TabsTrigger>
          <TabsTrigger value="archive"><Archive className="h-3.5 w-3.5 mr-1" />Бойгонӣ</TabsTrigger>
        </TabsList>

        {/* STUDENTS */}
        <TabsContent value="students" className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Ҷустуҷӯи донишҷӯ (ном ё рақами ID)…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Ном</TableHead>
                  <TableHead>Факулта</TableHead>
                  <TableHead>Гурӯҳ</TableHead>
                  <TableHead>Ҳолат</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStudents.map((s: any) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono text-sm">{s.student_id_number}</TableCell>
                    <TableCell className="font-medium">{s.profile?.last_name} {s.profile?.first_name}</TableCell>
                    <TableCell className="text-sm">{s.faculty?.name_tg}</TableCell>
                    <TableCell className="text-sm">{s.group?.name}</TableCell>
                    <TableCell><Badge variant={s.status === "active" ? "default" : "secondary"} className="text-xs">{STUDENT_STATUS_LABELS[s.status] ?? s.status}</Badge></TableCell>
                  </TableRow>
                ))}
                {filteredStudents.length === 0 && <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">Донишҷӯ нест</TableCell></TableRow>}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {/* ORDERS */}
        <TabsContent value="orders" className="space-y-4">
          <div className="flex justify-between items-center">
            <div className="flex gap-2">
              {selectedOrders.length > 0 && (
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="bg-primary/5 border-primary/20 text-primary"
                  onClick={() => bulkExecute.mutate()}
                  disabled={bulkExecute.isPending}
                >
                  {bulkExecute.isPending ? "Иҷро шуда истодааст..." : `Иҷрои дастаҷамъона (${selectedOrders.length})`}
                </Button>
              )}
            </div>
            <Button onClick={() => setOrderDialog(true)}><Plus className="h-4 w-4 mr-1" />Буйруқ сохтан</Button>
          </div>
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox
                      onCheckedChange={(checked) => {
                        if (checked) {
                          const approvable = orders.filter((o: any) => o.status === "approved").map((o: any) => o.id);
                          setSelectedOrders(approvable);
                        } else {
                          setSelectedOrders([]);
                        }
                      }}
                      checked={selectedOrders.length > 0 && selectedOrders.length === orders.filter((o: any) => o.status === "approved").length}
                    />
                  </TableHead>
                  <TableHead>Рақам</TableHead>
                  <TableHead>Донишҷӯ</TableHead>
                  <TableHead>Намуд</TableHead>
                  <TableHead>Ҳолат</TableHead>
                  <TableHead>Сана</TableHead>
                  <TableHead>Амал</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-6 text-muted-foreground">Буйруқ нест</TableCell></TableRow>
                ) : orders.map((o: any) => (
                  <TableRow key={o.id}>
                    <TableCell>
                      {o.status === "approved" && (
                        <Checkbox
                          checked={selectedOrders.includes(o.id)}
                          onCheckedChange={() => {
                            setSelectedOrders(prev =>
                              prev.includes(o.id) ? prev.filter(id => id !== o.id) : [...prev, o.id]
                            );
                          }}
                        />
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-sm">{o.order_number || "—"}</TableCell>
                    <TableCell>
                      <p className="font-medium text-sm">{o.student?.profile?.last_name} {o.student?.profile?.first_name}</p>
                      <p className="text-xs text-muted-foreground">{o.student?.student_id_number}</p>
                    </TableCell>
                    <TableCell><Badge variant="outline" className="text-xs">{ORDER_TYPE_LABELS[o.order_type] ?? o.order_type}</Badge></TableCell>
                    <TableCell><Badge variant={ORDER_STATUS_VARIANTS[o.status] ?? "secondary"} className="text-xs">{ORDER_STATUS_LABELS[o.status] ?? o.status}</Badge></TableCell>
                    <TableCell className="text-xs text-muted-foreground">{o.order_date || new Date(o.created_at).toLocaleDateString("tg-TJ")}</TableCell>
                    <TableCell>
                      {o.status !== "archived" && o.status !== "executed" && (
                        <Button size="sm" variant="outline" onClick={() => advanceOrder.mutate({ id: o.id, status: statusLookup[o.status] })}>
                          {o.status === "draft" ? "Фиристодан" : o.status === "submitted" ? "Тасдиқ" : o.status === "approved" ? "Иҷро" : ""}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>


        {/* ARCHIVE */}
        <TabsContent value="archive">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Рақами бойгонӣ</TableHead>
                  <TableHead>Донишҷӯ</TableHead>
                  <TableHead>Санаи бойгонӣ</TableHead>
                  <TableHead>Ҷои нигоҳдошт</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {archives.length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="text-center py-6 text-muted-foreground">Бойгонӣ холӣ</TableCell></TableRow>
                ) : archives.map((a: any) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-mono text-sm">{a.id?.slice(0,8) ?? "—"}</TableCell>
                    <TableCell>
                      <p className="font-medium text-sm">{a.student?.profile?.last_name} {a.student?.profile?.first_name}</p>
                      <p className="text-xs text-muted-foreground">{a.student?.student_id_number}</p>
                    </TableCell>
                    <TableCell className="text-sm">{new Date(a.archived_at).toLocaleDateString("tg-TJ")}</TableCell>
                    <TableCell className="text-sm">{a.archive_type ?? "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Create Order Dialog */}
      <Dialog open={orderDialog} onOpenChange={setOrderDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Буйруқ сохтан</DialogTitle></DialogHeader>
          <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
            <div>
              <Label>Донишҷӯ *</Label>
              <Select value={orderForm.student_id} onValueChange={v => setOrderForm(p => ({ ...p, student_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Интихоб кунед…" /></SelectTrigger>
                <SelectContent>
                  {(students as any[]).slice(0, 30).map((s: any) => (
                    <SelectItem key={s.id} value={s.id}>{s.profile?.last_name} {s.profile?.first_name} ({s.student_id_number})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Намуди буйруқ *</Label>
              <Select value={orderForm.type} onValueChange={v => setOrderForm(p => ({ ...p, type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(ORDER_TYPE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Рақами буйруқ</Label><Input value={orderForm.order_number} onChange={e => setOrderForm(p => ({ ...p, order_number: e.target.value }))} /></div>
              <div><Label>Санаи буйруқ</Label><Input type="date" value={orderForm.order_date} onChange={e => setOrderForm(p => ({ ...p, order_date: e.target.value }))} /></div>
            </div>
            <div><Label>Санаи амалисозӣ</Label><Input type="date" value={orderForm.effective_date} onChange={e => setOrderForm(p => ({ ...p, effective_date: e.target.value }))} /></div>
            <div><Label>Сабаб</Label><Textarea value={orderForm.reason} onChange={e => setOrderForm(p => ({ ...p, reason: e.target.value }))} rows={2} /></div>
            <div><Label>Изоҳ</Label><Textarea value={orderForm.notes} onChange={e => setOrderForm(p => ({ ...p, notes: e.target.value }))} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOrderDialog(false)}>Бекор</Button>
            <Button onClick={() => { if (!orderForm.student_id || !orderForm.type) return; createOrder.mutate(orderForm); }}>Захира</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
