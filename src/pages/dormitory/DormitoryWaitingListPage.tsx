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
import { cn } from "@/lib/utils";

function StatCard({ label, value, icon: Icon, color }: { label: string; value: number; icon: any; color: string }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-4">
      <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0", color)}>
        <Icon className="h-5 w-5 text-white" />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-800 leading-none">{value}</p>
        <p className="text-xs text-gray-400 mt-1 font-medium">{label}</p>
      </div>
    </div>
  );
}

function Avatar({ lastName, firstName }: { lastName?: string; firstName?: string }) {
  const initials = `${lastName?.[0] ?? ""}${firstName?.[0] ?? ""}`.toUpperCase() || "?";
  return (
    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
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
            student_id_number,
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
        .select("id, bed_number, room:dorm_rooms!dorm_beds_room_id_fkey(room_number, dormitory:dormitories!dorm_rooms_dormitory_id_fkey(name))")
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

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="h-2 bg-gradient-to-r from-amber-400 to-orange-500" />
        <div className="px-6 py-5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-amber-500 flex items-center justify-center">
            <Clock className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-800">Рӯйхати интизорӣ</h1>
            <p className="text-xs text-gray-400 mt-0.5">Дархостҳое, ки дар навбат ҳастанд</p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <StatCard label="Дар навбат"           value={waitlisted.length} icon={Users}     color="bg-amber-500" />
        <StatCard label="Ҷойҳои холӣ"          value={freeBeds.length}   icon={BedDouble} color="bg-emerald-500" />
        <StatCard label="Метавонад таъин шавад" value={canAllocate}       icon={UserCheck} color="bg-[#1e3a8a]" />
      </div>

      {/* Search */}
      <div className="relative max-w-xs">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <Input className="pl-9 h-9 bg-white border-gray-200 rounded-xl" placeholder="Ном, ID, гурӯҳ..."
          value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm text-gray-400 mt-3">Боргузорӣ...</p>
          </div>
        ) : isError ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-rose-500">Хато: {(queryError as any)?.message ?? "Маълумот гирифта нашуд"}</p>
          </div>
        ) : pagedRows.length === 0 ? (
          <div className="p-16 text-center">
            <Clock className="h-12 w-12 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-400">
              {search ? "Ёфт нашуд" : "Рӯйхати интизорӣ холист"}
            </p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/60">
                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide w-12">#</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide">Донишҷӯ</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden md:table-cell">Сабаб</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden sm:table-cell">Санаи дархост</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide">Ҳолат</th>
                {canManage && <th className="text-right px-5 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide">Амал</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {pagedRows.map((r: any, idx) => {
                const pos = (page - 1) * pageSize + idx + 1;
                return (
                  <tr key={r.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-4 py-3.5 text-center">
                      <span className="w-7 h-7 rounded-full bg-amber-50 text-amber-600 text-xs font-bold inline-flex items-center justify-center border border-amber-100">
                        {pos}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar lastName={r.student?.profile?.last_name} firstName={r.student?.profile?.first_name} />
                        <div>
                          <p className="text-sm font-semibold text-gray-800">
                            {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[11px] text-gray-400 font-mono">{r.student?.student_id_number}</span>
                            {r.student?.group?.name && (
                              <span className="text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded-full font-medium">{r.student.group.name}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 hidden md:table-cell">
                      <p className="text-xs text-gray-500 line-clamp-2 max-w-xs">{r.reason ?? "—"}</p>
                    </td>
                    <td className="px-4 py-3.5 hidden sm:table-cell">
                      <span className="text-xs text-gray-500">{format(new Date(r.created_at), "dd.MM.yyyy")}</span>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-700">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400" /> Интизорӣ
                      </span>
                    </td>
                    {canManage && (
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex gap-2 justify-end">
                          <Button size="sm" className="h-7 px-3 text-xs rounded-lg bg-[#1e3a8a] hover:bg-[#1e4096] text-white"
                            disabled={freeBeds.length === 0 || allocate.isPending}
                            title={freeBeds.length === 0 ? "Ҷойи холӣ нест" : undefined}
                            onClick={() => { setAllocDialog(r); setSelectedBed(""); setAllocNotes(""); }}>
                            <BedDouble className="h-3 w-3 mr-1" /> Таъин
                          </Button>
                          <Button size="sm" variant="outline"
                            className="h-7 px-3 text-xs rounded-lg text-rose-500 border-rose-100 hover:bg-rose-50"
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
        )}
        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-between">
            <p className="text-xs text-gray-400">{filtered.length} нафар · Саҳифа {page} / {totalPages}</p>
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
            <DialogTitle className="flex items-center gap-2">
              <BedDouble className="h-5 w-5 text-[#1e3a8a]" /> Таъин кардан ба хобгоҳ
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1">
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-100">
              <p className="font-semibold text-gray-800">{allocDialog?.student?.profile?.last_name} {allocDialog?.student?.profile?.first_name}</p>
              <p className="text-xs text-gray-500">{allocDialog?.student?.student_id_number}</p>
              {allocDialog?.reason && <p className="text-xs text-gray-400 mt-1 italic">"{allocDialog.reason}"</p>}
            </div>
            <div>
              <Label className="text-xs text-gray-500 font-semibold">Интихоби ҷой *</Label>
              {freeBeds.length === 0 ? (
                <p className="mt-2 text-sm text-rose-500 font-medium">Ҷойи холӣ дар ҳеч як хобгоҳ нест</p>
              ) : (
                <Select value={selectedBed} onValueChange={setSelectedBed}>
                  <SelectTrigger className="mt-1 rounded-lg"><SelectValue placeholder="Ҷой интихоб кунед..." /></SelectTrigger>
                  <SelectContent>
                    {freeBeds.map((b: any) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.room?.dormitory?.name} — Ҳ.{b.room?.room_number}, К.{b.bed_number}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
            <div>
              <Label className="text-xs text-gray-500 font-semibold">Изоҳ (ихтиёрӣ)</Label>
              <Textarea className="mt-1 rounded-lg resize-none" value={allocNotes} onChange={(e) => setAllocNotes(e.target.value)} rows={2} placeholder="Шарҳи иловагӣ..." />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-lg" onClick={() => setAllocDialog(null)}>Бекор</Button>
            <Button className="rounded-lg bg-[#1e3a8a] hover:bg-[#1e4096]"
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
