import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartBadge, SmartStatCard, SmartPagination } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Briefcase, Plus, Trash2, Clock, BookOpen, Users2, Layers } from "lucide-react";
import { toast } from "sonner";
import { useConfirm } from "@/components/smart";

const PAGE_SIZE = 20;

export default function HodLoadsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { confirm, dialog: confirmDialog } = useConfirm();
  const [open, setOpen] = useState(false);
  const [semFilter, setSemFilter] = useState<"all" | "autumn" | "spring">("all");
  const [page, setPage] = useState(0);
  const [form, setForm] = useState({
    teacher_id: "", subject_id: "", group_id: "", semester_id: "", hours_per_week: "2",
  });

  // ── role context ──────────────────────────────────────────────────────────
  const { data: headRole } = useQuery({
    queryKey: ["hod-role-loads", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("department_id, faculty_id")
        .eq("user_id", user!.id)
        .eq("role", "head_of_department")
        .is("revoked_at", null)
        .maybeSingle();
      return data;
    },
  });

  // ── teachers in department ────────────────────────────────────────────────
  const { data: teacherRows = [] } = useQuery({
    queryKey: ["hod-teachers-loads", headRole?.department_id],
    enabled: !!headRole?.department_id,
    queryFn: async () => {
      // Step 1: get user_ids of teachers in this department
      const { data: tp } = await supabase
        .from("teacher_profiles")
        .select("user_id")
        .eq("department_id", headRole!.department_id!);
      const userIds = (tp ?? []).map((t) => t.user_id).filter(Boolean);
      if (!userIds.length) return [];

      // Step 2: get their profile names
      const { data: profs } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name")
        .in("user_id", userIds);
      return (profs ?? []) as { user_id: string; first_name: string | null; last_name: string | null }[];
    },
  });

  // ── subjects in department ────────────────────────────────────────────────
  const { data: subjects = [] } = useQuery({
    queryKey: ["hod-subjects-loads", headRole?.department_id],
    enabled: !!headRole?.department_id,
    queryFn: async () => {
      const { data } = await supabase
        .from("subjects")
        .select("id, name_tg, code")
        .eq("department_id", headRole!.department_id!)
        .is("deleted_at", null)
        .order("name_tg");
      return data ?? [];
    },
  });

  // ── groups in faculty ─────────────────────────────────────────────────────
  const { data: groups = [] } = useQuery({
    queryKey: ["hod-groups-loads", headRole?.faculty_id],
    enabled: !!headRole?.faculty_id,
    queryFn: async () => {
      const { data } = await supabase
        .from("groups")
        .select("id, name, course")
        .eq("faculty_id", headRole!.faculty_id!)
        .is("deleted_at", null)
        .order("course")
        .order("name");
      return data ?? [];
    },
  });

  // ── semesters ─────────────────────────────────────────────────────────────
  const { data: semesters = [] } = useQuery({
    queryKey: ["hod-semesters"],
    queryFn: async () => {
      const { data } = await supabase
        .from("semesters")
        .select("id, type, academic_year:academic_years(name)")
        .order("start_date", { ascending: false })
        .limit(8);
      return data ?? [];
    },
  });

  // ── loads ─────────────────────────────────────────────────────────────────
  const teacherUserIds = teacherRows.map((t) => t.user_id);

  const { data: rawLoads = [], isLoading: loadsLoading } = useQuery({
    queryKey: ["hod-loads-page", headRole?.department_id, teacherUserIds.join(",")],
    enabled: teacherUserIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("teacher_loads")
        .select(`
          id, hours_per_week, status,
          subject:subjects(id, name_tg, code),
          group:groups(id, name),
          semester:semesters(id, type, academic_year:academic_years(name))
        `)
        .in("teacher_id", teacherUserIds)
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      if (error) throw error;

      // Attach teacher names from the teacherRows map
      const tMap = new Map(teacherRows.map((t) => [t.user_id, t]));

      // We need teacher_id per load — re-query to get teacher_id
      const { data: withTeacher } = await supabase
        .from("teacher_loads")
        .select("id, teacher_id")
        .in("teacher_id", teacherUserIds)
        .is("deleted_at", null);
      const idMap = new Map((withTeacher ?? []).map((r) => [r.id, r.teacher_id]));

      return (data ?? []).map((l: any) => {
        const tid = idMap.get(l.id);
        const tp = tid ? tMap.get(tid) : undefined;
        return {
          ...l,
          teacher_id: tid ?? "",
          teacherName: tp
            ? `${tp.last_name ?? ""} ${tp.first_name ?? ""}`.trim() || "—"
            : "—",
        };
      });
    },
  });

  // ── filter by semester type ────────────────────────────────────────────────
  const loads = useMemo(() => {
    if (semFilter === "all") return rawLoads as any[];
    return (rawLoads as any[]).filter((l) => l.semester?.type === semFilter);
  }, [rawLoads, semFilter]);

  const paged = loads.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  // ── stats ─────────────────────────────────────────────────────────────────
  const stats = useMemo(() => {
    const arr = rawLoads as any[];
    const autumn = arr.filter((l) => l.semester?.type === "autumn");
    const spring  = arr.filter((l) => l.semester?.type === "spring");
    const sumH = (a: any[]) => a.reduce((s, l) => s + (Number(l.hours_per_week) || 0), 0);
    return {
      total:  arr.length,
      hourA:  sumH(autumn),
      hourS:  sumH(spring),
      teachers: new Set(arr.map((l) => l.teacher_id)).size,
    };
  }, [rawLoads]);

  // ── mutations ─────────────────────────────────────────────────────────────
  const assign = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("teacher_loads").insert({
        teacher_id: form.teacher_id,
        subject_id:  form.subject_id,
        group_id:    form.group_id,
        semester_id: form.semester_id,
        hours_per_week: Number(form.hours_per_week) || 2,
        assigned_by: user!.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["hod-loads-page"] });
      setOpen(false);
      setForm({ teacher_id: "", subject_id: "", group_id: "", semester_id: "", hours_per_week: "2" });
      toast.success("Юклама таъин шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("teacher_loads")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["hod-loads-page"] });
      toast.success("Юклама ҳазф шуд");
    },
  });

  const teacherName = (uid: string) => {
    const t = teacherRows.find((r) => r.user_id === uid);
    return t ? `${t.last_name ?? ""} ${t.first_name ?? ""}`.trim() || "—" : "—";
  };

  if (!headRole?.department_id) {
    return (
      <SmartCard title="Юкламаҳои омӯзгорон" number="01">
        <p className="text-sm text-[hsl(var(--sm-text-muted))]">
          Шумо ба ягон кафедра таъин нашудаед. Ба администратор муроҷиат кунед.
        </p>
      </SmartCard>
    );
  }

  return (
    <div className="space-y-4">
      {confirmDialog}

      {/* ── stats ─────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SmartStatCard label="Ҳамагӣ юклама" value={stats.total} icon={Layers} tone="blue" />
        <SmartStatCard label="Омӯзгорон" value={stats.teachers} icon={Users2} tone="violet" />
        <SmartStatCard label="Соат (Баст 1 / Тирамоҳ)" value={stats.hourA} icon={Clock} tone="green" />
        <SmartStatCard label="Соат (Баст 2 / Баҳор)" value={stats.hourS} icon={Clock} tone="amber" />
      </div>

      {/* ── main table ────────────────────────────────────────────────────── */}
      <SmartCard
        title={`Юкламаҳои омӯзгорон${loads.length > 0 ? ` (${loads.length})` : ""}`}
        number="01"
        action={
          <div className="flex items-center gap-2">
            {/* Semester filter tabs */}
            <div className="flex rounded-lg border overflow-hidden text-xs">
              {(["all", "autumn", "spring"] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => { setSemFilter(v); setPage(0); }}
                  className={`px-3 py-1.5 font-medium transition-colors ${
                    semFilter === v
                      ? "bg-[hsl(var(--sm-primary))] text-white"
                      : "bg-white text-[hsl(var(--sm-text-muted))] hover:bg-gray-50"
                  }`}
                >
                  {v === "all" ? "Ҳама" : v === "autumn" ? "Баст 1" : "Баст 2"}
                </button>
              ))}
            </div>
            <Button size="sm" onClick={() => setOpen(true)} className="h-8">
              <Plus className="h-3.5 w-3.5 mr-1" /> Илова
            </Button>
          </div>
        }
      >
        {loadsLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10" />)}
          </div>
        ) : (
          <>
            <div className="rounded-lg border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-gray-50">
                    <TableHead className="text-xs">Омӯзгор</TableHead>
                    <TableHead className="text-xs">Фан</TableHead>
                    <TableHead className="text-xs">Гурӯҳ</TableHead>
                    <TableHead className="text-xs">Семестр</TableHead>
                    <TableHead className="text-xs text-center w-20">Соат/ҳ.</TableHead>
                    <TableHead className="w-16" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paged.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-sm text-muted-foreground py-10">
                        {semFilter !== "all"
                          ? `Барои ${semFilter === "autumn" ? "Баст 1" : "Баст 2"} юклама нест`
                          : "Юклама таъин нашудааст"}
                      </TableCell>
                    </TableRow>
                  ) : (
                    paged.map((l: any) => (
                      <TableRow key={l.id}>
                        <TableCell>
                          <div className="font-medium text-sm">{l.teacherName}</div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">{l.subject?.name_tg ?? "—"}</div>
                          {l.subject?.code && (
                            <div className="text-[10px] font-mono text-muted-foreground">{l.subject.code}</div>
                          )}
                        </TableCell>
                        <TableCell className="text-sm">{l.group?.name ?? "—"}</TableCell>
                        <TableCell>
                          <SmartBadge variant={l.semester?.type === "autumn" ? "info" : "warn"}>
                            {l.semester?.type === "autumn" ? "Баст 1" : l.semester?.type === "spring" ? "Баст 2" : l.semester?.type ?? "—"}
                          </SmartBadge>
                          <div className="text-[10px] text-muted-foreground mt-0.5">
                            {(l.semester as any)?.academic_year?.name ?? ""}
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          <span className="font-bold text-sm">{l.hours_per_week}</span>
                        </TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                            onClick={async () => {
                              if (await confirm({ title: "Юклама ҳазф карда шавад?", destructive: true }))
                                remove.mutate(l.id);
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
            <SmartPagination total={loads.length} page={page} pageSize={PAGE_SIZE} onPageChange={setPage} />
          </>
        )}
      </SmartCard>

      {/* ── assign dialog ──────────────────────────────────────────────────── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Briefcase className="h-4 w-4" /> Юклама таъин кардан
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div>
              <Label className="text-xs">Омӯзгор *</Label>
              <Select value={form.teacher_id} onValueChange={(v) => setForm((p) => ({ ...p, teacher_id: v }))}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Омӯзгорро интихоб кунед…" /></SelectTrigger>
                <SelectContent>
                  {teacherRows.map((t) => (
                    <SelectItem key={t.user_id} value={t.user_id}>
                      {`${t.last_name ?? ""} ${t.first_name ?? ""}`.trim() || t.user_id}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Фан *</Label>
              <Select value={form.subject_id} onValueChange={(v) => setForm((p) => ({ ...p, subject_id: v }))}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Фанро интихоб кунед…" /></SelectTrigger>
                <SelectContent>
                  {(subjects as any[]).map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.code ? `[${s.code}] ` : ""}{s.name_tg}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Гурӯҳ *</Label>
              <Select value={form.group_id} onValueChange={(v) => setForm((p) => ({ ...p, group_id: v }))}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Гурӯҳро интихоб кунед…" /></SelectTrigger>
                <SelectContent>
                  {(groups as any[]).map((g) => (
                    <SelectItem key={g.id} value={g.id}>{g.name} (курс {g.course})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Семестр *</Label>
              <Select value={form.semester_id} onValueChange={(v) => setForm((p) => ({ ...p, semester_id: v }))}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Семестрро интихоб кунед…" /></SelectTrigger>
                <SelectContent>
                  {(semesters as any[]).map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {(s.academic_year as any)?.name} — {s.type === "autumn" ? "Баст 1 (Тирамоҳ)" : s.type === "spring" ? "Баст 2 (Баҳор)" : s.type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Соат / ҳафта *</Label>
              <Input
                type="number"
                min={1}
                max={20}
                className="mt-1"
                value={form.hours_per_week}
                onChange={(e) => setForm((p) => ({ ...p, hours_per_week: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Бекор</Button>
            <Button
              onClick={() => assign.mutate()}
              disabled={assign.isPending || !form.teacher_id || !form.subject_id || !form.group_id || !form.semester_id}
            >
              {assign.isPending ? "Сабт…" : "Сабт кардан"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
