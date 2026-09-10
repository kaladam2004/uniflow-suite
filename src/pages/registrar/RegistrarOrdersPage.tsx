import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  FileText, CheckCircle, Plus, Search, Calendar, Clock, CheckCircle2,
} from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { initials } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const ORDER_TYPE_LABEL: Record<string, string> = {
  enroll: "Қабул",
  expel: "Ихроҷ",
  academic_leave: "Таътили академӣ",
  reinstate: "Барқарорсозӣ",
  transfer: "Интиқол",
};

const STATUS_LABEL: Record<string, string> = {
  draft: "Лоиҳа",
  issued: "Тасдиқшуда",
  executed: "Иҷрошуда",
  archived: "Бойгонӣ",
  rejected: "Радшуда",
};

const STATUS_STYLE: Record<string, { bg: string; color: string }> = {
  draft: { bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" },
  issued: { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
  executed: { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  archived: { bg: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" },
  rejected: { bg: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" },
};

export default function RegistrarOrdersPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");
  const [search, setSearch] = useState("");

  const [open, setOpen] = useState(false);
  const [viewOrder, setViewOrder] = useState<any>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    student_id: "",
    order_type: "enroll",
    order_number: "",
    reason: "",
    order_date: new Date().toISOString().split("T")[0],
    effective_date: new Date().toISOString().split("T")[0],
  });

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["registrar-orders"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("student_orders")
        .select(`
          *,
          student:students!student_orders_student_id_fkey(
            id, user_id, student_id_number, course,
            group:groups(name),
            profile:profiles!students_profile_fkey(first_name, last_name, avatar_url)
          )
        `)
        .is("deleted_at", null)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as any[];
    },
  });

  const { data: students = [] } = useQuery({
    queryKey: ["reg-all-students-for-orders"],
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select("id, student_id_number, course, group:groups(name), profile:profiles(first_name, last_name)")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const payload: any = { status };
      if (status === "issued") {
        payload.issued_by = user?.id;
        payload.issued_at = new Date().toISOString();
      }
      const { error } = await supabase.from("student_orders").update(payload).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["registrar-orders"] });
      toast.success("Фармон навсозӣ шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const submit = async () => {
    if (!form.student_id || !form.order_type || !form.order_number) {
      toast.error("Майдонҳои ҳатмиро пур кунед");
      return;
    }
    setCreating(true);
    try {
      const { error } = await supabase.from("student_orders").insert({
        student_id: form.student_id,
        order_type: form.order_type as any,
        order_number: form.order_number,
        reason: form.reason || null,
        status: "draft",
        order_date: form.order_date,
        effective_date: form.effective_date,
      } as any);
      if (error) throw error;
      toast.success("Фармон бомуваффақият сохта шуд");
      setOpen(false);
      setForm({ student_id: "", order_type: "enroll", order_number: "", reason: "", order_date: new Date().toISOString().split("T")[0], effective_date: new Date().toISOString().split("T")[0] });
      qc.invalidateQueries({ queryKey: ["registrar-orders"] });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setCreating(false);
    }
  };

  const filteredOrders = useMemo(() => {
    return orders.filter(o => {
      const matchesSearch = o.order_number?.toLowerCase().includes(search.toLowerCase()) ||
                            o.student?.profile?.last_name?.toLowerCase().includes(search.toLowerCase()) ||
                            o.student?.profile?.first_name?.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = filterStatus === "all" || o.status === filterStatus;
      const matchesType = filterType === "all" || o.order_type === filterType;
      return matchesSearch && matchesStatus && matchesType;
    });
  }, [orders, search, filterStatus, filterType]);

  const stats = {
    total: orders.length,
    draft: orders.filter(o => o.status === "draft").length,
    issued: orders.filter(o => o.status === "issued").length,
    executed: orders.filter(o => o.status === "executed").length,
  };

  const statTiles = [
    { label: "Ҳамагӣ", value: stats.total, icon: FileText, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: "Лоиҳа", value: stats.draft, icon: Clock, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
    { label: "Тасдиқшуда", value: stats.issued, icon: CheckCircle, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
    { label: "Иҷрошуда", value: stats.executed, icon: CheckCircle2, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
  ];

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Фармонҳои таълимӣ</h1>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Идоракунии фармонҳо ва қарорҳо оид ба донишҷӯён</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {statTiles.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Orders List */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <FileText className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            Рӯйхати фармонҳо
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{orders.length}</span>
          </h3>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto flex-wrap">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              <Input
                placeholder="Ҷустуҷӯи фармон..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 h-9 w-full sm:w-[200px] rounded-xl text-[13px]"
              />
            </div>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="h-9 w-full sm:w-[150px] rounded-xl text-[13px]">
                <SelectValue placeholder="Намуд" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Ҳамаи намудҳо</SelectItem>
                {Object.entries(ORDER_TYPE_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="h-9 w-full sm:w-[150px] rounded-xl text-[13px]">
                <SelectValue placeholder="Ҳолат" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Ҳама ҳолатҳо</SelectItem>
                {Object.entries(STATUS_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button onClick={() => setOpen(true)} className="h-9 rounded-xl gap-1.5 text-[13px]">
              <Plus className="h-4 w-4" /> Нав
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="py-16 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</div>
        ) : filteredOrders.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <FileText className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Фармонҳо ёфт нашуданд</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {filteredOrders.map(o => {
              const st = STATUS_STYLE[o.status] ?? { bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };
              return (
                <div
                  key={o.id}
                  className="flex items-center gap-3.5 px-5 py-3.5 transition-colors flex-wrap cursor-pointer"
                  onClick={() => setViewOrder(o)}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                >
                  <div className="w-11 h-11 rounded-xl flex flex-col items-center justify-center flex-shrink-0" style={{ background: "hsl(var(--muted))" }}>
                    <span className="text-[8px] font-semibold uppercase" style={{ color: "hsl(var(--muted-foreground))" }}>№</span>
                    <span className="text-[12px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{o.order_number || "—"}</span>
                  </div>

                  <div className="min-w-[180px]">
                    <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                      <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                        {ORDER_TYPE_LABEL[o.order_type] || o.order_type}
                      </Badge>
                      <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: st.bg, color: st.color }}>
                        {STATUS_LABEL[o.status] || o.status}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <Avatar className="h-6 w-6 flex-shrink-0">
                        <AvatarFallback className="text-[9px] font-bold" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                          {initials(o.student?.profile?.last_name, o.student?.profile?.first_name)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                        {o.student?.profile?.last_name} {o.student?.profile?.first_name}
                      </span>
                      <span className="text-[11px] font-semibold hidden sm:inline-block" style={{ color: "hsl(var(--muted-foreground))" }}>
                        ({o.student?.student_id_number})
                      </span>
                    </div>
                  </div>

                  <div className="hidden md:flex flex-col items-end ml-auto mr-4">
                    <span className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Санаи фармон</span>
                    <span className="flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                      <Calendar className="h-3 w-3" style={{ color: "hsl(var(--muted-foreground))" }} />
                      {o.order_date ? format(new Date(o.order_date), "dd.MM.yyyy") : "—"}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 sm:ml-auto md:ml-0" onClick={(e) => e.stopPropagation()}>
                    {o.status === "draft" && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 rounded-xl text-[11px] font-semibold px-3"
                          style={{ color: "hsl(160 68% 30%)", borderColor: "hsl(160 70% 36% / 0.3)" }}
                          disabled={updateStatus.isPending}
                          onClick={() => updateStatus.mutate({ id: o.id, status: "issued" })}
                        >
                          Тасдиқ
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 rounded-xl text-[11px] font-semibold px-3"
                          style={{ color: "hsl(0 72% 44%)", borderColor: "hsl(0 78% 52% / 0.25)" }}
                          disabled={updateStatus.isPending}
                          onClick={() => updateStatus.mutate({ id: o.id, status: "rejected" })}
                        >
                          Рад
                        </Button>
                      </>
                    )}
                    {o.status === "issued" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 rounded-xl text-[11px] font-semibold px-3"
                        style={{ color: "hsl(217 80% 48%)", borderColor: "hsl(217 91% 60% / 0.3)" }}
                        disabled={updateStatus.isPending}
                        onClick={() => updateStatus.mutate({ id: o.id, status: "executed" })}
                      >
                        Иҷро
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-2xl max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Эҷоди фармони нав</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ *</Label>
              <Select value={form.student_id} onValueChange={(v) => setForm({ ...form, student_id: v })}>
                <SelectTrigger className="rounded-xl h-9">
                  <SelectValue placeholder="Интихоб кунед" />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  {students.map((s: any) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.profile?.last_name} {s.profile?.first_name} ({s.student_id_number}) - Курси {s.course}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Намуд *</Label>
                <Select value={form.order_type} onValueChange={(v) => setForm({ ...form, order_type: v })}>
                  <SelectTrigger className="rounded-xl h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(ORDER_TYPE_LABEL).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Рақами фармон *</Label>
                <Input
                  value={form.order_number}
                  onChange={(e) => setForm({ ...form, order_number: e.target.value })}
                  className="rounded-xl h-9 text-[13px]"
                  placeholder="№..."
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Санаи барориш</Label>
                <Input
                  type="date"
                  value={form.order_date}
                  onChange={(e) => setForm({ ...form, order_date: e.target.value })}
                  className="rounded-xl h-9 text-[13px]"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Санаи эътибор</Label>
                <Input
                  type="date"
                  value={form.effective_date}
                  onChange={(e) => setForm({ ...form, effective_date: e.target.value })}
                  className="rounded-xl h-9 text-[13px]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Асос / Сабаб</Label>
              <Textarea
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                rows={3}
                className="rounded-xl resize-none text-[13px]"
                placeholder="Масалан: Аризаи донишҷӯ..."
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-xl" onClick={() => setOpen(false)}>Бекор</Button>
            <Button className="rounded-xl" onClick={submit} disabled={creating}>
              {creating ? "Дар ҳоли сабт..." : "Захира ва сохтан"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Sheet open={!!viewOrder} onOpenChange={(open) => !open && setViewOrder(null)}>
        <SheetContent className="w-full sm:max-w-md md:max-w-lg overflow-y-auto">
          <SheetHeader className="mb-6">
            <SheetTitle className="text-[18px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
              Тафсилоти фармон
            </SheetTitle>
          </SheetHeader>

          {viewOrder && (
            <div className="space-y-6">
              <div className="flex items-center gap-4 p-4 rounded-xl" style={{ background: "hsl(var(--muted)/0.4)" }}>
                <div className="w-12 h-12 rounded-xl flex flex-col items-center justify-center flex-shrink-0" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
                  <span className="text-[8px] font-semibold uppercase" style={{ color: "hsl(var(--muted-foreground))" }}>№</span>
                  <span className="text-[13px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{viewOrder.order_number || "—"}</span>
                </div>
                <div>
                  <h3 className="font-semibold text-[14px]" style={{ color: "hsl(var(--foreground))" }}>
                    {ORDER_TYPE_LABEL[viewOrder.order_type] || viewOrder.order_type}
                  </h3>
                  <p className="text-[12px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                    Санаи эҷод: {viewOrder.order_date ? format(new Date(viewOrder.order_date), "dd.MM.yyyy") : "—"}
                  </p>
                </div>
                <Badge className="ml-auto font-semibold rounded-lg text-[11px] border-0" 
                  style={{ background: (STATUS_STYLE[viewOrder.status] ?? STATUS_STYLE.draft).bg, color: (STATUS_STYLE[viewOrder.status] ?? STATUS_STYLE.draft).color }}>
                  {STATUS_LABEL[viewOrder.status] || viewOrder.status}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ</p>
                  <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                    {viewOrder.student?.profile?.last_name} {viewOrder.student?.profile?.first_name}
                  </p>
                  <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                    ID: {viewOrder.student?.student_id_number}
                  </p>
                </div>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Санаи иҷро (Effective)</p>
                  <p className="text-[13px] font-semibold flex items-center gap-1.5" style={{ color: "hsl(var(--foreground))" }}>
                    <Calendar className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                    {viewOrder.effective_date ? format(new Date(viewOrder.effective_date), "dd.MM.yyyy") : "—"}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Сабаб / Асос</p>
                <div className="p-4 rounded-xl text-[13.5px] leading-relaxed whitespace-pre-wrap" style={{ background: "hsl(var(--muted)/0.3)", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}>
                  {viewOrder.reason || "Сабаб нишон дода нашудааст."}
                </div>
              </div>

            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
