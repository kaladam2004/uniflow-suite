import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Home, Plus, CheckCircle, XCircle, Clock, BedDouble, Users, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

const APP_STATUS: Record<string, { label: string; variant: "default"|"secondary"|"destructive"|"outline" }> = {
  submitted:    { label: "Дархост",    variant: "secondary" },
  under_review: { label: "Кӯрас",      variant: "outline" },
  approved:     { label: "Тасдиқ",     variant: "default" },
  rejected:     { label: "Рад",        variant: "destructive" },
  waitlisted:   { label: "Навбат",     variant: "outline" },
  allocated:    { label: "Таъин шуд",  variant: "default" },
};

export default function DormitoryPage() {
  const { user, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const isManager = hasAnyRole(["super_admin", "dormitory_manager", "rector"]);
  const isStudent = hasAnyRole(["student"]);

  const [reviewDialog, setReviewDialog] = useState<any>(null);
  const [allocDialog, setAllocDialog] = useState<any>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [newStatus, setNewStatus] = useState("approved");
  const [selectedBed, setSelectedBed] = useState("");
  const [appDialog, setAppDialog] = useState(false);
  const [appReason, setAppReason] = useState("");

  // ── dormitory stats ────────────────────────────────────────
  const { data: dormitories = [] } = useQuery({
    queryKey: ["dormitories"],
    queryFn: async () => {
      const { data } = await supabase.from("dormitories").select("*").is("deleted_at", null);
      return data ?? [];
    },
  });

  const { data: roomStats } = useQuery({
    queryKey: ["dorm-room-stats"],
    queryFn: async () => {
      const { count: totalBeds } = await supabase.from("dorm_beds").select("*", { count: "exact", head: true });
      const { count: freeBeds }  = await supabase.from("dorm_beds").select("*", { count: "exact", head: true }).eq("status", "free");
      const { count: occupied }  = await supabase.from("dorm_beds").select("*", { count: "exact", head: true }).eq("status", "occupied");
      return { total: totalBeds ?? 0, free: freeBeds ?? 0, occupied: occupied ?? 0 };
    },
    enabled: isManager,
  });

  // ── applications ───────────────────────────────────────────
  const { data: applications = [], isLoading } = useQuery({
    queryKey: ["dorm-applications"],
    queryFn: async () => {
      const { data } = await supabase
        .from("dorm_applications")
        .select(`
          *,
          student:students(
            id, student_id_number,
            profile:profiles!students_profile_fkey(first_name, last_name),
            group:groups(name),
            faculty:faculties(name_tg)
          )
        `)
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
    enabled: isManager,
  });

  // ── free beds ──────────────────────────────────────────────
  const { data: freeBeds = [] } = useQuery({
    queryKey: ["free-beds"],
    queryFn: async () => {
      const { data } = await supabase
        .from("dorm_beds")
        .select("*, room:dorm_rooms(room_number, dormitory:dormitories(name))")
        .eq("status", "free");
      return data ?? [];
    },
    enabled: isManager,
  });

  // ── student own application ────────────────────────────────
  const { data: myStudent } = useQuery({
    queryKey: ["my-student", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("students").select("id").eq("user_id", user!.id).maybeSingle();
      return data;
    },
    enabled: isStudent && !!user,
  });

  const { data: myApp } = useQuery({
    queryKey: ["my-dorm-app", myStudent?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("dorm_applications")
        .select("*")
        .eq("student_id", myStudent!.id)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data;
    },
    enabled: isStudent && !!myStudent,
  });

  const { data: myAllocation } = useQuery({
    queryKey: ["my-allocation", myStudent?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("dorm_allocations")
        .select("*, bed:dorm_beds(bed_number, room:dorm_rooms(room_number, dormitory:dormitories(name, address)))")
        .eq("student_id", myStudent!.id)
        .eq("is_active", true)
        .maybeSingle();
      return data;
    },
    enabled: isStudent && !!myStudent,
  });

  // ── mutations ──────────────────────────────────────────────
  const submitApp = useMutation({
    mutationFn: async () => {
      const { data: ay } = await supabase.from("academic_years").select("id").eq("is_current", true).maybeSingle();
      const { error } = await supabase.from("dorm_applications").insert({ student_id: myStudent!.id, reason: appReason, academic_year_id: ay?.id });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["my-dorm-app"] }); setAppDialog(false); setAppReason(""); toast.success("Дархост фиристода шуд"); },
    onError: (e: any) => toast.error(e.message),
  });

  const updateApp = useMutation({
    mutationFn: async ({ id, status, note }: { id: string; status: string; note: string }) => {
      const { error } = await supabase.from("dorm_applications").update({ status: status as any, review_notes: note || null, reviewed_by: user!.id, reviewed_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["dorm-applications"] }); setReviewDialog(null); toast.success("Ҳолат навсозӣ шуд"); },
    onError: () => toast.error("Хато"),
  });

  const allocateBed = useMutation({
    mutationFn: async ({ appId, studentId, bedId }: { appId: string; studentId: string; bedId: string }) => {
      const { error: e1 } = await supabase.from("dorm_allocations").insert({ application_id: appId, student_id: studentId, bed_id: bedId, start_date: new Date().toISOString().slice(0, 10) });
      if (e1) throw e1;
      const { error: e2 } = await supabase.from("dorm_beds").update({ status: "occupied" as any }).eq("id", bedId);
      if (e2) throw e2;
      await supabase.from("dorm_applications").update({ status: "allocated" as any }).eq("id", appId);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["dorm-applications", "free-beds", "dorm-room-stats"] }); setAllocDialog(null); toast.success("Ҷой таъин шуд"); },
    onError: (e: any) => toast.error(e.message),
  });

  // ─────────────────────────────────────────────────────────
  // STUDENT VIEW
  if (isStudent) {
    const appStatus = APP_STATUS[myApp?.status ?? ""];
    
    return (
      <div className="max-w-4xl mx-auto p-6 space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
              <Home className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">Хобгоҳ</h1>
              <p className="text-sm text-muted-foreground">Идоракунии ҷойи истиқомат ва дархостҳо</p>
            </div>
          </div>
          {myApp && !myAllocation && (
            <Badge variant={appStatus?.variant ?? "secondary"} className="h-8 px-4 text-sm font-bold shadow-sm">
              {appStatus?.label ?? myApp.status}
            </Badge>
          )}
        </div>

        {/* Current allocation Card */}
        {myAllocation ? (
          <Card className="border-none shadow-premium bg-gradient-to-br from-indigo-50 to-white overflow-hidden relative">
            <div className="absolute top-0 left-0 w-1.5 h-full bg-indigo-600" />
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2 text-indigo-600 font-bold uppercase tracking-wider text-xs">
                <CheckCircle className="h-4 w-4" /> Ҷойи ҷории шумо
              </div>
            </CardHeader>
            <CardContent className="space-y-6 pt-2">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="h-10 w-10 rounded bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                      <BedDouble className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground uppercase font-bold tracking-tight">Хобгоҳ ва хона</p>
                      <p className="font-extrabold text-lg">{myAllocation.bed?.room?.dormitory?.name}</p>
                      <p className="text-sm text-indigo-600 font-medium">Хонаи {myAllocation.bed?.room?.room_number} • Кат №{myAllocation.bed?.bed_number}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="h-10 w-10 rounded bg-gray-100 text-gray-600 flex items-center justify-center shrink-0">
                      <Clock className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground uppercase font-bold tracking-tight">Санаи ҷойгиршавӣ</p>
                      <p className="font-bold">{new Date(myAllocation.start_date).toLocaleDateString("tg-TJ")}</p>
                    </div>
                  </div>
                </div>
                <div className="bg-white/60 rounded-2xl p-4 border border-indigo-50 space-y-3">
                  <p className="text-xs font-bold text-gray-800 uppercase">Талаботҳо:</p>
                  <ul className="text-sm space-y-2 text-muted-foreground">
                    <li className="flex items-center gap-2 italic">✓ Риояи тартибот дар хобгоҳ</li>
                    <li className="flex items-center gap-2 italic">✓ Пардохти саривақтӣ</li>
                    <li className="flex items-center gap-2 italic">✓ Тозагии ҳуҷра</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : myApp ? (
          /* Application status step-by-step */
          <Card className="border-none shadow-premium bg-white">
            <CardHeader>
              <CardTitle className="text-lg font-bold">Раванди дархости шумо</CardTitle>
            </CardHeader>
            <CardContent className="space-y-8">
               <div className="flex items-center w-full">
                  <div className="flex flex-col items-center flex-1">
                    <div className="h-10 w-10 rounded-full bg-green-500 text-white flex items-center justify-center font-bold">1</div>
                    <p className="text-[10px] mt-2 font-bold uppercase">Фиристода шуд</p>
                  </div>
                  <div className="h-0.5 flex-1 bg-green-500" />
                  <div className="flex flex-col items-center flex-1">
                    <div className={`h-10 w-10 rounded-full flex items-center justify-center font-bold ${['under_review', 'approved', 'allocated'].includes(myApp.status) ? 'bg-green-500 text-white' : 'bg-muted text-muted-foreground'}`}>2</div>
                    <p className="text-[10px] mt-2 font-bold uppercase">Дар баррасӣ</p>
                  </div>
                  <div className={`h-0.5 flex-1 ${['approved', 'allocated'].includes(myApp.status) ? 'bg-green-500' : 'bg-muted'}`} />
                  <div className="flex flex-col items-center flex-1">
                    <div className={`h-10 w-10 rounded-full flex items-center justify-center font-bold ${['allocated'].includes(myApp.status) ? 'bg-green-500 text-white' : 'bg-muted text-muted-foreground'}`}>3</div>
                    <p className="text-[10px] mt-2 font-bold uppercase">Таъин шуд</p>
                  </div>
               </div>

               {myApp.review_notes && (
                 <div className="p-4 rounded-xl bg-rose-50 border border-rose-100 flex gap-3">
                   <AlertTriangle className="h-5 w-5 text-rose-500 shrink-0" />
                   <div>
                     <p className="text-sm font-bold text-rose-900">Изоҳи мудир:</p>
                     <p className="text-sm text-rose-800/80 italic">"{myApp.review_notes}"</p>
                   </div>
                 </div>
               )}
               
               <div className="text-center">
                 <p className="text-xs text-muted-foreground">Дархости №{myApp.id.slice(0,8)} аз {new Date(myApp.created_at).toLocaleDateString("tg-TJ")}</p>
               </div>
            </CardContent>
          </Card>
        ) : (
          /* No application */
          <Card className="border-none shadow-premium bg-white p-8 text-center">
            <BedDouble className="h-16 w-16 mx-auto mb-6 text-gray-200" />
            <h3 className="text-xl font-bold text-gray-800">Дархост барои хобгоҳ</h3>
            <p className="text-muted-foreground max-w-sm mx-auto mt-2 pb-6">Шумо то ҳол барои гирифтани ҷой дар хобгоҳ дархост нафиристодаед.</p>
            <Button onClick={() => setAppDialog(true)} className="bg-indigo-600 hover:bg-indigo-700 px-8 shadow-lg shadow-indigo-100">
              <Plus className="h-4 w-4 mr-2" /> Ҳозир дархост додан
            </Button>
          </Card>
        )}

        <Dialog open={appDialog} onOpenChange={setAppDialog}>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle className="text-2xl font-black">Дархост барои хобгоҳ</DialogTitle>
              <DialogDescription>Лутфан сабаби зарурияти хобгоҳро муфассал баён кунед.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Сабаби дархост *</Label>
                <Textarea 
                  value={appReason} 
                  onChange={e => setAppReason(e.target.value)} 
                  placeholder="Масалан: Ман аз минтақаи дурдаст ҳастам ва ба ҷои зист ниёз дорам…" 
                  rows={6}
                  className="bg-muted/30 focus-visible:ring-indigo-500" 
                />
              </div>
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button variant="outline" onClick={() => setAppDialog(false)} className="flex-1">Бекор</Button>
              <Button onClick={() => submitApp.mutate()} className="bg-indigo-600 hover:bg-indigo-700 flex-1">Фиристодан</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }


  // ─────────────────────────────────────────────────────────
  // MANAGER VIEW
  return (
    <div className="p-6 space-y-6 max-w-7xl">
      <div className="flex items-center gap-3">
        <Home className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Идораи хобгоҳ</h1>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="p-4 rounded-lg bg-muted/40 space-y-1">
          <p className="text-xs text-muted-foreground">Ҳамаи катҳо</p>
          <p className="text-3xl font-bold">{roomStats?.total ?? 0}</p>
        </div>
        <div className="p-4 rounded-lg bg-green-50 dark:bg-green-950 space-y-1">
          <p className="text-xs text-muted-foreground">Озод</p>
          <p className="text-3xl font-bold text-green-700 dark:text-green-300">{roomStats?.free ?? 0}</p>
        </div>
        <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950 space-y-1">
          <p className="text-xs text-muted-foreground">Банд</p>
          <p className="text-3xl font-bold text-red-700 dark:text-red-300">{roomStats?.occupied ?? 0}</p>
        </div>
      </div>

      <Tabs defaultValue="applications">
        <TabsList>
          <TabsTrigger value="applications"><Users className="h-3.5 w-3.5 mr-1" />Дархостҳо</TabsTrigger>
          <TabsTrigger value="dormitories"><BedDouble className="h-3.5 w-3.5 mr-1" />Хобгоҳҳо</TabsTrigger>
        </TabsList>

        <TabsContent value="applications">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Донишҷӯ</TableHead>
                  <TableHead>Факулта / Гурӯҳ</TableHead>
                  <TableHead>Ҳолат</TableHead>
                  <TableHead>Сана</TableHead>
                  <TableHead>Амал</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">Боркунӣ…</TableCell></TableRow>
                ) : applications.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">Дархост нест</TableCell></TableRow>
                ) : applications.map(a => {
                  const st = APP_STATUS[a.status];
                  return (
                    <TableRow key={a.id}>
                      <TableCell>
                        <p className="font-medium">{(a.student as any)?.profile?.last_name} {(a.student as any)?.profile?.first_name}</p>
                        <p className="text-xs text-muted-foreground font-mono">{(a.student as any)?.student_id_number}</p>
                      </TableCell>
                      <TableCell className="text-sm">{a.student?.faculty?.name_tg} / {a.student?.group?.name}</TableCell>
                      <TableCell><Badge variant={st?.variant ?? "secondary"} className="text-xs">{st?.label}</Badge></TableCell>
                      <TableCell className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleDateString("tg-TJ")}</TableCell>
                      <TableCell className="flex gap-1">
                        {(a.status === "submitted" || a.status === "under_review") && (
                          <>
                            <Button size="sm" variant="outline" onClick={() => { setReviewDialog(a); setNewStatus("approved"); }}>Кӯрас</Button>
                            <Button size="sm" variant="default" onClick={() => { setAllocDialog(a); setSelectedBed(""); }}>Ҷой</Button>
                          </>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="dormitories">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {dormitories.map(d => (
              <Card key={d.id}>
                <CardHeader><CardTitle className="text-base">{d.name}</CardTitle></CardHeader>
                <CardContent className="text-sm space-y-1">
                  {d.address && <p className="text-muted-foreground">{d.address}</p>}
                  <p>Умумӣ хонаҳо: <strong>{d.total_rooms}</strong></p>
                </CardContent>
              </Card>
            ))}
            {dormitories.length === 0 && <p className="text-muted-foreground">Хобгоҳ сабт нашудааст</p>}
          </div>
        </TabsContent>
      </Tabs>

      {/* Review Dialog */}
      <Dialog open={!!reviewDialog} onOpenChange={() => setReviewDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Дархостро кӯрас кардан</DialogTitle></DialogHeader>
          {reviewDialog && (
            <div className="space-y-3">
              <div className="p-3 rounded bg-muted/40 text-sm">
                <p className="font-medium">{(reviewDialog.student as any)?.profile?.last_name} {(reviewDialog.student as any)?.profile?.first_name}</p>
                {reviewDialog.reason && <p className="text-muted-foreground mt-1">{reviewDialog.reason}</p>}
              </div>
              <Select value={newStatus} onValueChange={setNewStatus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="approved">Тасдиқ</SelectItem>
                  <SelectItem value="rejected">Рад</SelectItem>
                  <SelectItem value="waitlisted">Навбат</SelectItem>
                  <SelectItem value="under_review">Кӯрас</SelectItem>
                </SelectContent>
              </Select>
              <div><Label>Изоҳ</Label><Textarea value={reviewNote} onChange={e => setReviewNote(e.target.value)} rows={2} /></div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewDialog(null)}>Бекор</Button>
            <Button onClick={() => updateApp.mutate({ id: reviewDialog.id, status: newStatus, note: reviewNote })}>Тасдиқ</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Allocate Bed Dialog */}
      <Dialog open={!!allocDialog} onOpenChange={() => setAllocDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Ҷой таъин кардан</DialogTitle></DialogHeader>
          {allocDialog && (
            <div className="space-y-3">
              <p className="text-sm font-medium">{(allocDialog.student as any)?.profile?.last_name} {(allocDialog.student as any)?.profile?.first_name}</p>
              <div>
                <Label>Кат интихоб кунед</Label>
                <Select value={selectedBed} onValueChange={setSelectedBed}>
                  <SelectTrigger><SelectValue placeholder="Кат…" /></SelectTrigger>
                  <SelectContent>
                    {freeBeds.map(b => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.room?.dormitory?.name} — Хона {b.room?.room_number} — Кат {b.bed_number}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setAllocDialog(null)}>Бекор</Button>
            <Button disabled={!selectedBed} onClick={() => allocateBed.mutate({ appId: allocDialog.id, studentId: allocDialog.student_id, bedId: selectedBed })}>Таъин кардан</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
