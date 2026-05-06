import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Users2, GraduationCap, BookOpen, ChevronRight, UserPlus, Loader2 } from "lucide-react";
import { initials } from "@/lib/utils";
import { toast } from "sonner";

interface GroupRow {
  id: string;
  name: string;
  code: string;
  course: number;
  studentCount: number;
  curatorName: string | null;
  avgGpa: number | null;
}

interface StudentRow {
  id: string;
  user_id: string;
  fullName: string;
  studentNumber: string | null;
  status: string | null;
  fundingType: string | null;
}

export default function DeanGroupsPage() {
  const navigate = useNavigate();
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;

  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Sheet state
  const [selectedGroup, setSelectedGroup] = useState<GroupRow | null>(null);
  const [groupStudents, setGroupStudents] = useState<StudentRow[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(false);

  useEffect(() => {
    if (!facultyId) return;
    (async () => {
      try {
        setLoading(true);
        const { data: grps } = await supabase
          .from("groups")
          .select("id, name, code, course, curator_id")
          .eq("faculty_id", facultyId)
          .is("deleted_at", null)
          .order("course")
          .order("name");

        const enriched: GroupRow[] = await Promise.all(
          (grps ?? []).map(async (g) => {
            const [{ data: students }, { data: curator }] = await Promise.all([
              supabase.from("students").select("id").eq("group_id", g.id),
              g.curator_id
                ? supabase.from("profiles").select("first_name, last_name").eq("user_id", g.curator_id).maybeSingle()
                : Promise.resolve({ data: null }),
            ]);
            const sids = (students ?? []).map((s) => s.id);
            let avgGpa: number | null = null;
            if (sids.length > 0) {
              const { data: results } = await supabase
                .from("final_results")
                .select("final_score")
                .in("student_id", sids);
              const valid = (results ?? []).filter((r) => r.final_score != null);
              if (valid.length > 0)
                avgGpa = valid.reduce((a, r) => a + Number(r.final_score), 0) / valid.length;
            }
            return {
              id: g.id,
              name: g.name,
              code: g.code ?? g.name,
              course: g.course,
              studentCount: sids.length,
              curatorName: curator
                ? [curator.last_name, curator.first_name].filter(Boolean).join(" ") || null
                : null,
              avgGpa,
            };
          })
        );
        setGroups(enriched);
      } catch (error: any) {
        toast.error("Хатогӣ ҳангоми боргузории гурӯҳҳо: " + error.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [facultyId]);

  const openGroup = async (g: GroupRow) => {
    setSelectedGroup(g);
    setStudentsLoading(true);
    const { data: studs } = await supabase
      .from("students")
      .select("id, user_id, student_id_number, status, funding_type")
      .eq("group_id", g.id)
      .is("deleted_at", null)
      .order("created_at");
    const userIds = (studs ?? []).map((s) => s.user_id).filter(Boolean);
    const { data: profs } = userIds.length
      ? await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds)
      : { data: [] as any[] };
    const pMap = new Map((profs ?? []).map((p: any) => [p.user_id, p]));
    setGroupStudents(
      (studs ?? []).map((s) => {
        const p = pMap.get(s.user_id);
        return {
          id: s.id,
          user_id: s.user_id,
          fullName: p ? `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || "—" : "—",
          studentNumber: s.student_id_number ?? null,
          status: s.status ?? null,
          fundingType: s.funding_type ?? null,
        };
      })
    );
    setStudentsLoading(false);
  };

  // ── Curator assignment ────────────────────────────────────────────────
  const [curatorDialog, setCuratorDialog] = useState(false);
  const [curatorCandidates, setCuratorCandidates] = useState<{ user_id: string; name: string }[]>([]);
  const [selectedCuratorId, setSelectedCuratorId] = useState<string>("");
  const [savingCurator, setSavingCurator] = useState(false);

  const openCuratorDialog = async () => {
    if (!selectedGroup) return;
    setCuratorDialog(true);
    setSelectedCuratorId("");
    // Candidates: existing teachers/curators in the faculty (or any teacher)
    const { data: roles } = await supabase
      .from("user_roles")
      .select("user_id")
      .in("role", ["teacher", "curator"])
      .is("revoked_at", null);
    const ids = Array.from(new Set((roles ?? []).map((r) => r.user_id)));
    if (ids.length === 0) {
      setCuratorCandidates([]);
      return;
    }
    const { data: profs } = await supabase
      .from("profiles")
      .select("user_id, first_name, last_name")
      .in("user_id", ids);
    setCuratorCandidates(
      (profs ?? []).map((p: any) => ({
        user_id: p.user_id,
        name: `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || p.user_id.slice(0, 8),
      })).sort((a, b) => a.name.localeCompare(b.name)),
    );
  };

  const assignCurator = async () => {
    if (!selectedGroup || !selectedCuratorId) return;
    setSavingCurator(true);
    try {
      // 1) Revoke previous curators for this group
      await supabase
        .from("user_roles")
        .update({ revoked_at: new Date().toISOString() })
        .eq("group_id", selectedGroup.id)
        .eq("role", "curator")
        .is("revoked_at", null);

      // 2) Insert new curator role
      const { error: insErr } = await supabase.from("user_roles").insert({
        user_id: selectedCuratorId,
        role: "curator",
        group_id: selectedGroup.id,
      });
      if (insErr) throw insErr;

      // 3) Update groups.curator_id
      const { error: gErr } = await supabase
        .from("groups")
        .update({ curator_id: selectedCuratorId })
        .eq("id", selectedGroup.id);
      if (gErr) throw gErr;

      toast.success("Куратор таъин шуд");
      // refresh local state
      const cand = curatorCandidates.find((c) => c.user_id === selectedCuratorId);
      const updatedName = cand?.name ?? null;
      setGroups((prev) => prev.map((g) => g.id === selectedGroup.id ? { ...g, curatorName: updatedName } : g));
      setSelectedGroup({ ...selectedGroup, curatorName: updatedName });
      setCuratorDialog(false);
    } catch (e: any) {
      toast.error(e.message ?? "Хатогӣ");
    } finally {
      setSavingCurator(false);
    }
  };

  return (
    <>
      <SmartCard
        title={`Гурӯҳҳои факултет (${groups.length})`}
        number="01"
      >
        {loading ? (
          <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
        ) : (
          <SmartTable
            rows={groups}
            rowKey={(r) => r.id}
            emptyMessage="Гурӯҳ нест"
            columns={[
              {
                key: "name",
                header: "Гурӯҳ",
                render: (r) => (
                  <button
                    onClick={() => openGroup(r)}
                    className="flex items-center gap-1.5 font-semibold text-[hsl(var(--sm-primary))] hover:underline text-left"
                  >
                    {r.name}
                    <ChevronRight className="h-3.5 w-3.5 opacity-60" />
                  </button>
                ),
              },
              { key: "course", header: "Курс", render: (r) => `${r.course}`, width: "70px", numeric: true },
              {
                key: "stu",
                header: "Донишҷӯён",
                render: (r) => <SmartBadge variant="info">{r.studentCount}</SmartBadge>,
                numeric: true,
                width: "110px",
              },
              { key: "cur", header: "Куратор", render: (r) => r.curatorName ?? <span className="text-muted-foreground">—</span> },
              {
                key: "gpa",
                header: "GPA",
                numeric: true,
                width: "90px",
                render: (r) =>
                  r.avgGpa == null ? (
                    <SmartBadge variant="neutral">—</SmartBadge>
                  ) : (
                    <SmartBadge variant={r.avgGpa >= 76 ? "success" : r.avgGpa >= 70 ? "info" : r.avgGpa >= 50 ? "warn" : "danger"}>
                      {r.avgGpa.toFixed(1)}
                    </SmartBadge>
                  ),
              },
            ]}
          />
        )}
      </SmartCard>

      {/* ── Group detail sheet ─────────────────────────────────────────────── */}
      <Sheet open={!!selectedGroup} onOpenChange={(o) => !o && setSelectedGroup(null)}>
        <SheetContent className="w-full sm:max-w-2xl overflow-y-auto">
          {selectedGroup && (
            <>
              <SheetHeader className="mb-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <SheetTitle className="text-xl">{selectedGroup.name}</SheetTitle>
                    <div className="flex flex-wrap gap-2 text-sm text-muted-foreground mt-1">
                      <span>Курс {selectedGroup.course}</span>
                      {selectedGroup.curatorName && <span>· Куратор: {selectedGroup.curatorName}</span>}
                      {selectedGroup.avgGpa && <span>· GPA: {selectedGroup.avgGpa.toFixed(1)}</span>}
                    </div>
                  </div>
                  <Button size="sm" variant="outline" onClick={openCuratorDialog} className="gap-1.5 shrink-0">
                    <UserPlus className="h-3.5 w-3.5" />
                    {selectedGroup.curatorName ? "Тағйир" : "Куратор таъин"}
                  </Button>
                </div>
              </SheetHeader>

              <div className="grid grid-cols-3 gap-3 mb-5">
                <SmartStatCard label="Донишҷӯён" value={selectedGroup.studentCount} icon={GraduationCap} tone="blue" />
                <SmartStatCard label="Курс" value={selectedGroup.course} icon={BookOpen} tone="violet" />
                <SmartStatCard
                  label="GPA"
                  value={selectedGroup.avgGpa?.toFixed(1) ?? "—"}
                  icon={Users2}
                  tone={selectedGroup.avgGpa && selectedGroup.avgGpa >= 76 ? "green" : "amber"}
                />
              </div>

              <h3 className="text-sm font-semibold mb-2 text-[hsl(var(--sm-text-muted))] uppercase tracking-wide">
                Донишҷӯёни гурӯҳ
              </h3>

              {studentsLoading ? (
                <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
              ) : groupStudents.length === 0 ? (
                <p className="text-sm text-muted-foreground py-6 text-center">Донишҷӯ нест</p>
              ) : (
                <div className="space-y-1">
                  {groupStudents.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => {
                        setSelectedGroup(null);
                        navigate(`/shared/students/${s.id}`);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-[hsl(var(--sm-primary))]/5 transition-colors text-left group"
                    >
                      <Avatar className="h-9 w-9 shrink-0">
                        <AvatarFallback className="bg-[hsl(var(--sm-primary))]/10 text-[hsl(var(--sm-primary))] text-xs font-bold">
                          {initials(s.fullName.split(" ")[1], s.fullName.split(" ")[0])}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm group-hover:text-[hsl(var(--sm-primary))] transition-colors">
                          {s.fullName}
                        </div>
                        {s.studentNumber && (
                          <div className="text-[10px] font-mono text-muted-foreground uppercase">{s.studentNumber}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <SmartBadge variant={s.status === "active" ? "success" : s.status === "expelled" ? "danger" : "neutral"}>
                          {s.status === "active" ? "Фаъол" : s.status ?? "—"}
                        </SmartBadge>
                        <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-[hsl(var(--sm-primary))] transition-colors" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* ── Assign Curator dialog ──────────────────────────────────────── */}
      <Dialog open={curatorDialog} onOpenChange={setCuratorDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Куратор таъин кардан</DialogTitle>
          </DialogHeader>
          <div className="py-2">
            <Select value={selectedCuratorId} onValueChange={setSelectedCuratorId}>
              <SelectTrigger><SelectValue placeholder="Кураторро интихоб кунед" /></SelectTrigger>
              <SelectContent>
                {curatorCandidates.map((c) => (
                  <SelectItem key={c.user_id} value={c.user_id}>{c.name}</SelectItem>
                ))}
                {curatorCandidates.length === 0 && (
                  <div className="px-3 py-2 text-sm text-muted-foreground">Номзад нест</div>
                )}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground mt-2">
              Як куратор танҳо ба як гурӯҳ таъин мешавад. Кураторҳои қаблии ин гурӯҳ автоматӣ бекор мешаванд.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCuratorDialog(false)}>Бекор</Button>
            <Button onClick={assignCurator} disabled={!selectedCuratorId || savingCurator}>
              {savingCurator && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
              Тасдиқ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
