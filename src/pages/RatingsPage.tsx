import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Lock, Save, Unlock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { useEnumLabels } from "@/lib/enums";
import { useAuth } from "@/contexts/AuthContext";

interface Group { id: string; name: string; }
interface Subject { id: string; code: string; name_tg: string; name_ru: string; }
interface Semester { id: string; type: string; is_current: boolean; }
interface Student { id: string; student_id_number: string; first_name?: string; last_name?: string; }
interface Rating { id: string; student_id: string; kind: "R1" | "R2"; score: number; is_locked: boolean; }

export default function RatingsPage() {
  const { t, i18n } = useTranslation();
  const labels = useEnumLabels();
  const { user, hasAnyRole } = useAuth();
  const canLock = hasAnyRole(["super_admin", "dean", "vice_dean", "head_of_department"]);

  const [groups, setGroups] = useState<Group[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [ratings, setRatings] = useState<Rating[]>([]);

  const [groupId, setGroupId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [semesterId, setSemesterId] = useState("");
  const [kind, setKind] = useState<"R1" | "R2">("R1");

  const [scores, setScores] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void (async () => {
      const [g, s, sem] = await Promise.all([
        supabase.from("groups").select("id, name").is("deleted_at", null).eq("is_active", true).order("name"),
        supabase.from("subjects").select("id, code, name_tg, name_ru").is("deleted_at", null).order("code"),
        supabase.from("semesters").select("id, type, is_current").order("start_date", { ascending: false }),
      ]);
      setGroups((g.data ?? []) as Group[]);
      setSubjects((s.data ?? []) as Subject[]);
      const sems = (sem.data ?? []) as Semester[];
      setSemesters(sems);
      setSemesterId(sems.find((x) => x.is_current)?.id ?? sems[0]?.id ?? "");
    })();
  }, []);

  const loadData = async () => {
    if (!groupId || !subjectId || !semesterId) return;
    const { data: studs } = await supabase
      .from("students")
      .select("id, user_id, student_id_number")
      .eq("group_id", groupId).is("deleted_at", null);
    const userIds = (studs ?? []).map((s: any) => s.user_id);
    const { data: profs } = userIds.length
      ? await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds)
      : { data: [] as any };
    const merged = (studs ?? []).map((s: any) => {
      const p = (profs ?? []).find((p: any) => p.user_id === s.user_id);
      return { id: s.id, student_id_number: s.student_id_number, first_name: p?.first_name, last_name: p?.last_name };
    }) as Student[];
    merged.sort((a, b) => (a.last_name ?? "").localeCompare(b.last_name ?? ""));
    setStudents(merged);

    const { data: rt } = await supabase
      .from("ratings")
      .select("*")
      .eq("group_id", groupId)
      .eq("subject_id", subjectId)
      .eq("semester_id", semesterId);
    setRatings((rt ?? []) as Rating[]);

    const sc: Record<string, string> = {};
    (rt ?? []).filter((r: any) => r.kind === kind).forEach((r: any) => { sc[r.student_id] = String(r.score); });
    setScores(sc);
  };

  useEffect(() => { void loadData(); }, [groupId, subjectId, semesterId, kind]);

  const ratingFor = (studentId: string, k: "R1" | "R2") =>
    ratings.find((r) => r.student_id === studentId && r.kind === k);

  const isAnyLocked = useMemo(
    () => ratings.some((r) => r.kind === kind && r.is_locked),
    [ratings, kind],
  );

  const saveAll = async () => {
    if (!groupId || !subjectId || !semesterId || !user) return;
    setSaving(true);
    const rows = students
      .filter((s) => scores[s.id] !== undefined && scores[s.id] !== "")
      .map((s) => ({
        group_id: groupId,
        subject_id: subjectId,
        semester_id: semesterId,
        student_id: s.id,
        kind,
        score: Number(scores[s.id]),
        teacher_id: user.id,
      }));
    if (!rows.length) { setSaving(false); return; }
    const { error } = await supabase
      .from("ratings")
      .upsert(rows, { onConflict: "student_id,subject_id,semester_id,kind" });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(t("common.success"));
    void loadData();
  };

  const toggleLock = async () => {
    if (!canLock) return;
    const lock = !isAnyLocked;
    const { error } = await supabase
      .from("ratings")
      .update({
        is_locked: lock,
        locked_at: lock ? new Date().toISOString() : null,
        locked_by: lock ? user?.id : null,
      })
      .eq("group_id", groupId)
      .eq("subject_id", subjectId)
      .eq("semester_id", semesterId)
      .eq("kind", kind);
    if (error) return toast.error(error.message);
    toast.success(t("common.success"));
    void loadData();
  };

  return (
    <div className="space-y-4 max-w-[1400px]">
      <PageHeader title={t("ratings.title")} description={t("results.formula")} />

      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="grid md:grid-cols-4 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">{t("schedule.group")}</Label>
              <Select value={groupId} onValueChange={setGroupId}>
                <SelectTrigger><SelectValue placeholder={t("common.select")} /></SelectTrigger>
                <SelectContent>
                  {groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t("schedule.subject")}</Label>
              <Select value={subjectId} onValueChange={setSubjectId}>
                <SelectTrigger><SelectValue placeholder={t("common.select")} /></SelectTrigger>
                <SelectContent>
                  {subjects.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.code} — {i18n.language === "ru" ? s.name_ru : s.name_tg}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t("ratings.semester")}</Label>
              <Select value={semesterId} onValueChange={setSemesterId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {semesters.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {labels.semesterType(s.type as any)}{s.is_current ? " (★)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t("ratings.ratingType")}</Label>
              <Select value={kind} onValueChange={(v) => setKind(v as any)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="R1">{t("ratings.r1")}</SelectItem>
                  <SelectItem value="R2">{t("ratings.r2")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {groupId && subjectId && semesterId && (
            <div className="flex items-center gap-2 flex-wrap">
              <Button onClick={saveAll} disabled={saving || isAnyLocked} className="bg-gradient-primary">
                <Save className="h-4 w-4 mr-1" />
                {saving ? t("common.saving") : t("ratings.saveRatings")}
              </Button>
              {canLock && students.length > 0 && (
                <Button variant="outline" onClick={toggleLock}>
                  {isAnyLocked ? <Unlock className="h-4 w-4 mr-1" /> : <Lock className="h-4 w-4 mr-1" />}
                  {isAnyLocked ? t("ratings.unlock") : t("ratings.lock")}
                </Button>
              )}
              {isAnyLocked && <Badge variant="outline" className="bg-muted">{t("ratings.locked")}</Badge>}
            </div>
          )}
        </CardContent>
      </Card>

      {groupId && subjectId && (
        <Card>
          <CardContent className="pt-6">
            {students.length === 0 ? <EmptyState /> : (
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[60px]">№</TableHead>
                      <TableHead>{t("students.fullName")}</TableHead>
                      <TableHead className="w-[180px]">{kind} {t("ratings.score")} (0-100)</TableHead>
                      <TableHead className="w-[80px] text-center">R1</TableHead>
                      <TableHead className="w-[80px] text-center">R2</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {students.map((s, i) => {
                      const r1 = ratingFor(s.id, "R1");
                      const r2 = ratingFor(s.id, "R2");
                      return (
                        <TableRow key={s.id}>
                          <TableCell className="text-xs text-muted-foreground">{i + 1}</TableCell>
                          <TableCell className="font-medium text-sm">
                            {s.last_name} {s.first_name}
                            <div className="text-[10px] text-muted-foreground font-mono">{s.student_id_number}</div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1.5">
                              <Input
                                type="number" min={-1} max={100} step="0.5"
                                disabled={isAnyLocked}
                                value={scores[s.id] ?? ""}
                                onChange={(e) => setScores({ ...scores, [s.id]: e.target.value })}
                                className="w-24"
                              />
                              <button
                                type="button"
                                disabled={isAnyLocked}
                                title={t("ratings.nbTooltip")}
                                onClick={() => setScores({ ...scores, [s.id]: "-1" })}
                                className={`shrink-0 px-2 py-1 rounded text-xs font-bold border transition-colors ${
                                  scores[s.id] === "-1"
                                    ? "bg-destructive text-destructive-foreground border-destructive"
                                    : "border-input text-muted-foreground hover:bg-destructive/10 hover:text-destructive hover:border-destructive/40"
                                } disabled:opacity-40 disabled:cursor-not-allowed`}
                              >
                                {t("ratings.nb")}
                              </button>
                            </div>
                          </TableCell>
                          <TableCell className="text-center font-mono text-sm">
                            {r1
                              ? r1.score === -1
                                ? <Badge variant="destructive" className="text-[10px] px-1.5">{t("ratings.nb")}</Badge>
                                : <span>{r1.score}{r1.is_locked && <Lock className="h-3 w-3 inline ml-1 text-muted-foreground" />}</span>
                              : "—"}
                          </TableCell>
                          <TableCell className="text-center font-mono text-sm">
                            {r2
                              ? r2.score === -1
                                ? <Badge variant="destructive" className="text-[10px] px-1.5">{t("ratings.nb")}</Badge>
                                : <span>{r2.score}{r2.is_locked && <Lock className="h-3 w-3 inline ml-1 text-muted-foreground" />}</span>
                              : "—"}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
