import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Clock, BedDouble, UserCheck, Users, Search,
  ChevronLeft, ChevronRight, Loader2, X, Check,
} from "lucide-react";
import { format } from "date-fns";
import { confirmDialog } from "@/lib/confirmDialog";
import { toast } from "sonner";

function Avatar({ lastName, firstName }: { lastName?: string; firstName?: string }) {
  const initials = `${lastName?.[0] ?? ""}${firstName?.[0] ?? ""}`.toUpperCase() || "?";
  return (
    <div className="h-9 w-9 rounded-full flex items-center justify-center text-[11px] font-bold flex-shrink-0"
      style={{ background: "hsl(38 92% 50% / 0.15)", color: "hsl(38 84% 38%)" }}>
      {initials}
    </div>
  );
}

export default function DormitoryWaitingListPage() {
  const { hasAnyRole } = useAuth();
  const canManage = hasAnyRole(["super_admin", "rector", "dormitory_manager"]);
  const qc = useQueryClient();
  const [allocDialog, setAllocDialog] = useState<any>(null);
  const [selectedBed, setSelectedBed] = useState("");
  const [allocNotes, setAllocNotes] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const { data: waitlisted = [], isLoading, isError, error: queryError } = useQuery({
    queryKey: ["dorm-waitlist"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_applications")
        .select(`
          id, created_at, reason,
          student:students!dorm_applications_student_id_fkey(
            student_id_number, gender,
            profile:profiles!students_profile_fkey(first_name, last_name),
            group:groups(name)
          )
        `)
        .eq("status", "waitlisted")
        .is("deleted_at", null)
        .order("created_at");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const { data: freeBeds = [] } = useQuery({
    queryKey: ["dorm-free-beds"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_beds")
        .select("id, bed_number, room:dorm_rooms!dorm_beds_room_id_fkey(room_number, gender, dormitory:dormitories!dorm_rooms_dormitory_id_fkey(name))")
        .eq("status", "free");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const allocate = useMutation({
    mutationFn: async ({ appId, bedId }: { appId: string; bedId: string }) => {
      const { error } = await supabase.rpc("dorm_allocate_from_waitlist" as any, {
        p_application_id: appId, p_bed_id: bedId, p_review_notes: allocNotes || null,
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dorm-waitlist"] });
      qc.invalidateQueries({ queryKey: ["dorm-free-beds"] });
      qc.invalidateQueries({ queryKey: ["dorm-rooms"] });
      qc.invalidateQueries({ queryKey: ["dorm-residents"] });
      qc.invalidateQueries({ queryKey: ["dorm-applications"] });
      setAllocDialog(null); setSelectedBed(""); setAllocNotes("");
      toast.success("Донишҷӯ ба хобгоҳ таъин шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const rejectApp = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("dorm_review_application" as any, {
        p_application_id: id, p_new_status: "rejected", p_review_notes: "Аз рӯйхати интизорӣ рад шуд",
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dorm-waitlist"] });
      qc.invalidateQueries({ queryKey: ["dorm-applications"] });
      toast.success("Дархост рад шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return waitlisted;
    return waitlisted.filter((r: any) =>
      `${r.student?.profile?.last_name ?? ""} ${r.student?.profile?.first_name ?? ""}`.toLowerCase().includes(q) ||
      String(r.student?.student_id_number ?? "").toLowerCase().includes(q) ||
      String(r.student?.group?.name ?? "").toLowerCase().includes(q)
    );
  }, [waitlisted, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pagedRows  = filtered.slice((page - 1) * pageSize, page * pageSize);
  const canAllocate = Math.min(waitlisted.length, freeBeds.length);

  const mainStats = [
    { label: "Дар навбат", value: waitlisted.length, icon: Users, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
    { label: "Ҷойҳои холӣ", value: freeBeds.length, icon: BedDouble, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: "Метавонад таъин шавад", value: canAllocate, icon: UserCheck, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
  ];

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Рӯйхати интизорӣ</h1>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Дархостҳое, ки дар навбат ҳастанд</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {mainStats.map((s) => (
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

      {/* List */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <Clock className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            Навбат
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{filtered.length}</span>
          </h3>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            <Input
              placeholder="Ном, ID, гурӯҳ..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="pl-9 h-9 w-full sm:w-[220px] rounded-xl text-[13px]"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <div className="h-8 w-8 rounded-full border-2 animate-spin" style={{ borderColor: "hsl(38 92% 50%)", borderTopColor: "transparent" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</p>
          </div>
        ) : isError ? (
          <div className="py-16 text-center">
            <p className="text-[13px] font-semibold" style={{ color: "hsl(0 72% 44%)" }}>Хато: {(queryError as any)?.message ?? "Маълумот гирифта нашуд"}</p>
          </div>
        ) : pagedRows.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <Clock className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
              {search ? "Ёфт нашуд" : "Рӯйхати интизорӣ холист"}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--muted)/0.4)" }}>
                  <th className="text-center px-4 py-3 text-[10.5px] font-semibold uppercase tracking-wide w-12" style={{ color: "hsl(var(--muted-foreground))" }}>#</th>
                  <th className="text-left px-5 py-3 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ</th>
                  <th className="text-left px-4 py-3 text-[10.5px] font-semibold uppercase tracking-wide hidden md:table-cell" style={{ color: "hsl(var(--muted-foreground))" }}>Сабаб</th>
                  <th className="text-left px-4 py-3 text-[10.5px] font-semibold uppercase tracking-wide hidden sm:table-cell" style={{ color: "hsl(var(--muted-foreground))" }}>Санаи дархост</th>
                  <th className="text-center px-4 py-3 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳолат</th>
                  {canManage && <th className="text-right px-5 py-3 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Амал</th>}
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
                {pagedRows.map((r: any, idx) => {
                  const pos = (page - 1) * pageSize + idx + 1;
                  return (
                    <tr key={r.id} className="transition-colors"
                      onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
                      <td className="px-4 py-3.5 text-center">
                        <span className="h-7 w-7 rounded-full text-[11px] font-bold inline-flex items-center justify-center"
                          style={{ background: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)", border: "1px solid hsl(38 92% 50% / 0.25)" }}>
                          {pos}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <Avatar lastName={r.student?.profile?.last_name} firstName={r.student?.profile?.first_name} />
                          <div>
                            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                              {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-[10.5px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>{r.student?.student_id_number}</span>
                              {r.student?.group?.name && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{r.student.group.name}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 hidden md:table-cell">
                        <p className="text-[12px] line-clamp-2 max-w-xs" style={{ color: "hsl(var(--muted-foreground))" }}>{r.reason ?? "—"}</p>
                      </td>
                      <td className="px-4 py-3.5 hidden sm:table-cell">
                        <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{format(new Date(r.created_at), "dd.MM.yyyy")}</span>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2.5 py-1 rounded-full"
                          style={{ background: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)" }}>
                          <span className="h-1.5 w-1.5 rounded-full" style={{ background: "hsl(38 92% 50%)" }} /> Интизорӣ
                        </span>
                      </td>
                      {canManage && (
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex gap-2 justify-end">
                            <Button size="sm" className="h-7 px-3 text-[11px] rounded-lg text-white"
                              style={{ background: "hsl(258 76% 50%)" }}
                              disabled={freeBeds.length === 0 || allocate.isPending}
                              title={freeBeds.length === 0 ? "Ҷойи холӣ нест" : undefined}
                              onClick={() => { setAllocDialog(r); setSelectedBed(""); setAllocNotes(""); }}>
                              <BedDouble className="h-3 w-3 mr-1" /> Таъин
                            </Button>
                            <Button size="sm" variant="outline"
                              className="h-7 px-3 text-[11px] rounded-lg"
                              style={{ color: "hsl(0 72% 44%)", borderColor: "hsl(0 78% 52% / 0.25)" }}
                              disabled={rejectApp.isPending}
                              onClick={async () => {
                                const ok = await confirmDialog({
                                  title: "Рад кардани дархост",
                                  description: `${r.student?.profile?.last_name} ${r.student?.profile?.first_name} — аз навбат хориҷ карда мешавад.`,
                                });
                                if (ok) rejectApp.mutate(r.id);
                              }}>
                              <X className="h-3 w-3 mr-1" /> Рад
                            </Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {totalPages > 1 && (
          <div className="px-5 py-3 flex items-center justify-between" style={{ borderTop: "1px solid hsl(var(--border))" }}>
            <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{filtered.length} нафар · Саҳифа {page} / {totalPages}</p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="rounded-lg h-8 w-8 p-0" disabled={page === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="outline" className="rounded-lg h-8 w-8 p-0" disabled={page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Allocate dialog */}
      <Dialog open={!!allocDialog} onOpenChange={() => { setAllocDialog(null); setSelectedBed(""); }}>
        <DialogContent className="rounded-2xl max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
              <BedDouble className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} /> Таъин кардан ба хобгоҳ
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1">
            <div className="p-4 rounded-xl" style={{ background: "hsl(38 92% 50% / 0.08)", border: "1px solid hsl(38 92% 50% / 0.2)" }}>
              <p className="font-semibold text-[13px]" style={{ color: "hsl(var(--foreground))" }}>{allocDialog?.student?.profile?.last_name} {allocDialog?.student?.profile?.first_name}</p>
              <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{allocDialog?.student?.student_id_number}</p>
              {allocDialog?.reason && <p className="text-[12px] mt-1 italic" style={{ color: "hsl(var(--muted-foreground))" }}>&ldquo;{allocDialog.reason}&rdquo;</p>}
            </div>
            <div>
              <Label className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Интихоби ҷой *</Label>
              {freeBeds.length === 0 ? (
                <p className="mt-2 text-[13px] font-medium" style={{ color: "hsl(0 72% 44%)" }}>Ҷойи холӣ дар ҳеч як хобгоҳ нест</p>
              ) : (() => {
                const studentGender = allocDialog?.student?.gender as string | null | undefined;
                const genderMatched = studentGender
                  ? freeBeds.filter((b: any) => !b.room?.gender || b.room.gender === "any" || b.room.gender === studentGender)
                  : freeBeds;
                const visibleBeds = genderMatched.length > 0 ? genderMatched : freeBeds;
                const noMatchFallback = studentGender && genderMatched.length === 0;
                return (
                  <>
                    {noMatchFallback && (
                      <p className="mt-1 mb-1.5 text-[11px] font-semibold" style={{ color: "hsl(38 84% 38%)" }}>
                        Ҷои холии мувофиқ ба ҷинс ({studentGender === "male" ? "мардона" : "занона"}) нест — ҳамаи ҷойҳо нишон дода мешаванд.
                      </p>
                    )}
                    <Select value={selectedBed} onValueChange={setSelectedBed}>
                      <SelectTrigger className="mt-1 rounded-lg"><SelectValue placeholder="Ҷой интихоб кунед..." /></SelectTrigger>
                      <SelectContent>
                        {visibleBeds.map((b: any) => (
                          <SelectItem key={b.id} value={b.id}>
                            {b.room?.dormitory?.name} — Ҳ.{b.room?.room_number}, К.{b.bed_number}
                            {b.room?.gender && b.room.gender !== "any" ? ` (${b.room.gender === "male" ? "мардона" : "занона"})` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </>
                );
              })()}
            </div>
            <div>
              <Label className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Изоҳ (ихтиёрӣ)</Label>
              <Textarea className="mt-1 rounded-lg resize-none" value={allocNotes} onChange={(e) => setAllocNotes(e.target.value)} rows={2} placeholder="Шарҳи иловагӣ..." />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-lg" onClick={() => setAllocDialog(null)}>Бекор</Button>
            <Button className="rounded-lg text-white" style={{ background: "hsl(258 76% 50%)" }}
              disabled={!selectedBed || allocate.isPending || freeBeds.length === 0}
              onClick={() => allocate.mutate({ appId: allocDialog.id, bedId: selectedBed })}>
              {allocate.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Check className="h-4 w-4 mr-1" />}
              Тасдиқ ва таъин кардан
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
