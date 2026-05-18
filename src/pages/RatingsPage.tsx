import { useEffect, useMemo, useState } from "react";
import { Lock, Save, Unlock, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useEnumLabels } from "@/lib/enums";
import { useAuth } from "@/contexts/AuthContext";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { useTranslation } from "react-i18next";

interface Group    { id: string; name: string; }
interface Subject  { id: string; code: string; name_tg: string; name_ru: string; }
interface Semester { id: string; type: string; is_current: boolean; }
interface Student  { id: string; student_id_number: string; first_name?: string; last_name?: string; }
interface Rating   { id: string; student_id: string; kind: "R1" | "R2"; score: number; is_locked: boolean; }

export default function RatingsPage() {
  const labels = useEnumLabels();
  const { user, hasAnyRole } = useAuth();
  const { t } = useTranslation();
  const canLock = hasAnyRole(["super_admin", "dean", "vice_dean", "head_of_department"]);
  const isTeacherOnly = hasAnyRole(["teacher"]) && !hasAnyRole(["super_admin", "dean", "vice_dean", "head_of_department", "rector"]);

  const [groups,    setGroups]    = useState<Group[]>([]);
  const [subjects,  setSubjects]  = useState<Subject[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [students,  setStudents]  = useState<Student[]>([]);
  const [ratings,   setRatings]   = useState<Rating[]>([]);
  const [isPeriodActive, setIsPeriodActive] = useState<boolean | null>(null);
  const [teacherGroupIds, setTeacherGroupIds] = useState<Set<string> | null>(null);
  const [teacherSubjectIds, setTeacherSubjectIds] = useState<Set<string> | null>(null);

  const [groupId,    setGroupId]    = useState("");
  const [subjectId,  setSubjectId]  = useState("");
  const [semesterId, setSemesterId] = useState("");
  const [kind,       setKind]       = useState<"R1" | "R2">("R1");

  const [scores,  setScores]  = useState<Record<string, string>>({});
  const [saving,  setSaving]  = useState(false);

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
      const currentSem = sems.find((x) => x.is_current)?.id ?? sems[0]?.id ?? "";
      setSemesterId(currentSem);

      if (isTeacherOnly && user) {
        const { data: loads } = await supabase
          .from("teacher_loads")
          .select("group_id, subject_id")
          .eq("teacher_id", user.id)
          .is("deleted_at", null);
        setTeacherGroupIds(new Set((loads ?? []).map((l: any) => l.group_id)));
        setTeacherSubjectIds(new Set((loads ?? []).map((l: any) => l.subject_id)));
      }
    })();
  }, []);

  useEffect(() => {
    if (!semesterId) { setIsPeriodActive(null); return; }
    void (async () => {
      const { data } = await supabase
        .from("rating_periods")
        .select("id")
        .eq("semester_id", semesterId)
        .eq("kind", kind)
        .eq("status", "active")
        .maybeSingle();
      setIsPeriodActive(!!data);
    })();
  }, [semesterId, kind]);

  const visibleGroups = useMemo(
    () => (isTeacherOnly && teacherGroupIds ? groups.filter((g) => teacherGroupIds.has(g.id)) : groups),
    [groups, isTeacherOnly, teacherGroupIds],
  );
  const visibleSubjects = useMemo(
    () => (isTeacherOnly && teacherSubjectIds ? subjects.filter((s) => teacherSubjectIds.has(s.id)) : subjects),
    [subjects, isTeacherOnly, teacherSubjectIds],
  );

  const loadData = async () => {
    if (!groupId || !subjectId || !semesterId) return;
    const { data: studs } = await supabase.from("students").select("id, user_id, student_id_number").eq("group_id", groupId).is("deleted_at", null);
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
    const { data: rt } = await supabase.from("ratings").select("*").eq("group_id", groupId).eq("subject_id", subjectId).eq("semester_id", semesterId);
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
      .map((s) => ({ group_id: groupId, subject_id: subjectId, semester_id: semesterId, student_id: s.id, kind, score: Number(scores[s.id]), teacher_id: user.id }));
    if (!rows.length) { setSaving(false); return; }
    const { error } = await supabase.from("ratings").upsert(rows, { onConflict: "student_id,subject_id,semester_id,kind" });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(t('ratings.saved'));
    void loadData();
  };

  const toggleLock = async () => {
    if (!canLock) return;
    const lock = !isAnyLocked;
    const { error } = await supabase.from("ratings").update({ is_locked: lock, locked_at: lock ? new Date().toISOString() : null, locked_by: lock ? user?.id : null }).eq("group_id", groupId).eq("subject_id", subjectId).eq("semester_id", semesterId).eq("kind", kind);
    if (error) return toast.error(error.message);
    toast.success(t('ratings.toggledOk'));
    void loadData();
  };

  const avgNum = (sid: string): number | null => {
    const r1 = ratingFor(sid, "R1");
    const r2 = ratingFor(sid, "R2");
    const vals = [r1?.score, r2?.score].filter((v) => v !== undefined && v !== null && v !== -1) as number[];
    if (!vals.length) return null;
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  };

  const avg = (sid: string): string => {
    const n = avgNum(sid);
    return n !== null ? n.toFixed(1) : "—";
  };

  const statusLabel = (sid: string) => {
    const n = avgNum(sid);
    if (n === null) return { text: t('ratings.none'), cls: "text-gray-400" };
    if (n >= 90) return { text: t('ratings.excellent'), cls: "text-emerald-600 font-semibold" };
    if (n >= 76) return { text: t('ratings.good'),      cls: "text-blue-600 font-semibold" };
    if (n >= 70) return { text: t('ratings.satisfactory'), cls: "text-amber-500 font-semibold" };
    if (n >= 50) return { text: t('ratings.weak'),      cls: "text-orange-500 font-semibold" };
    return { text: t('ratings.insufficient'), cls: "text-red-500 font-semibold" };
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="smart-page-h1">{t('ratings.pageTitle')}</h1>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="border-green-600 text-green-700 hover:bg-green-50"
            onClick={() => {
              if (!students.length) return;
              const header = ["#", t('common.fullName'), "ID", "R1", "R2", `${kind} ${t('ratings.score')}`];
              const lines = [header.join(",")];
              students.forEach((s, i) => {
                const r1 = ratingFor(s.id, "R1");
                const r2 = ratingFor(s.id, "R2");
                lines.push([i + 1, `"${s.last_name ?? ""} ${s.first_name ?? ""}"`, s.student_id_number, r1?.score ?? "", r2?.score ?? "", scores[s.id] ?? ""].join(","));
              });
              const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a"); a.href = url; a.download = `ratings-${kind}-${new Date().toISOString().slice(0,10)}.csv`; a.click();
              URL.revokeObjectURL(url);
              toast.success(t('ratings.csvExported'));
            }}>
            <Download className="h-4 w-4 mr-2" /> {t('ratings.exportCsv')}
          </Button>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <Button size="sm" className="bg-[#1e3a8a] hover:bg-[#1e40af] text-white"
                    onClick={saveAll}
                    disabled={saving || isAnyLocked || !groupId || !subjectId || !isPeriodActive}>
                    <Save className="h-4 w-4 mr-2" />
                    {saving ? t('common.saving') : t('ratings.submitBtn')}
                  </Button>
                </span>
              </TooltipTrigger>
              {(isAnyLocked || !groupId || !subjectId || !isPeriodActive) && (
                <TooltipContent>
                  {!groupId ? t('journal.selectGroup') :
                   !subjectId ? t('journal.selectSubject') :
                   !isPeriodActive ? t('ratings.periodInactive') :
                   t('ratings.lockedMsg')}
                </TooltipContent>
              )}
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      {/* Filters */}
      <PremiumCard className="p-4">
        <div className="flex items-end gap-3 flex-wrap">
          <div className="min-w-[140px]">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">{t('ratings.period')}</p>
            <Select value={kind} onValueChange={(v) => setKind(v as any)}>
              <SelectTrigger className="h-10 bg-background"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="R1">{t('ratings.r1Label')}</SelectItem>
                <SelectItem value="R2">{t('ratings.r2Label')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-[180px] flex-1">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">{t('common.subject')}</p>
            <Select value={subjectId} onValueChange={setSubjectId}>
              <SelectTrigger className="h-10 bg-background"><SelectValue placeholder={t('common.select')} /></SelectTrigger>
              <SelectContent>
                {visibleSubjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-[140px]">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">{t('common.group')}</p>
            <Select value={groupId} onValueChange={setGroupId}>
              <SelectTrigger className="h-10 bg-background"><SelectValue placeholder={t('common.select')} /></SelectTrigger>
              <SelectContent>
                {visibleGroups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-[140px]">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">{t('ratings.semester')}</p>
            <Select value={semesterId} onValueChange={setSemesterId}>
              <SelectTrigger className="h-10 bg-background"><SelectValue /></SelectTrigger>
              <SelectContent>
                {semesters.map((s) => (
                  <SelectItem key={s.id} value={s.id}>{labels.semesterType(s.type as any)}{s.is_current ? " ★" : ""}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {canLock && students.length > 0 && (
            <Button variant="outline" size="sm" className="h-10 mt-auto" onClick={toggleLock}>
              {isAnyLocked ? <Unlock className="h-4 w-4 mr-1" /> : <Lock className="h-4 w-4 mr-1" />}
              {isAnyLocked ? t('ratings.unlock') : t('ratings.lock')}
            </Button>
          )}
        </div>
      </PremiumCard>

      {/* Active period indicator */}
      {groupId && subjectId && isPeriodActive !== null && (
        <div className={`flex items-center gap-2 rounded-xl px-4 py-2.5 border ${
          isPeriodActive ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"
        }`}>
          <span className={`w-2 h-2 rounded-full shrink-0 ${isPeriodActive ? "bg-green-500" : "bg-red-500"}`} />
          <span className={`text-sm font-medium ${isPeriodActive ? "text-green-700" : "text-red-700"}`}>
            {isPeriodActive
              ? <>{t('ratings.periodActive')} {isAnyLocked && <span className="ml-2 text-amber-600">{t('ratings.lockedNote')}</span>}</>
              : t('ratings.periodInactiveNote', { kind })}
          </span>
        </div>
      )}

      {/* Table */}
      {groupId && subjectId ? (
        <PremiumCard className="p-0 overflow-hidden">
          {students.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">{t('ratings.noStudents')}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="smart-table w-full">
                <thead>
                  <tr>
                    <th className="w-12 text-center">№</th>
                    <th>{t('common.fullName')}</th>
                    <th className="w-24 text-center">R1</th>
                    <th className="w-24 text-center">R2</th>
                    <th className="w-24 text-center">{t('ratings.average')}</th>
                    <th className="w-32">{t('common.status')}</th>
                    <th className="w-40">{kind} {t('ratings.score')}</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s, i) => {
                    const r1 = ratingFor(s.id, "R1");
                    const r2 = ratingFor(s.id, "R2");
                    const st = statusLabel(s.id);
                    return (
                      <tr key={s.id} className="hover:bg-muted/30 transition-colors">
                        <td className="text-center font-mono text-xs text-muted-foreground">{i + 1}</td>
                        <td>
                          <div className="font-bold text-foreground text-sm">{s.last_name} {s.first_name}</div>
                          <div className="text-[10px] text-muted-foreground font-mono mt-0.5">{s.student_id_number}</div>
                        </td>
                        <td className="text-center font-mono text-xs font-bold">
                          {r1 ? (r1.score === -1 ? <span className="text-destructive">{t('ratings.nb')}</span> : r1.score) : <span className="text-muted-foreground/30">—</span>}
                        </td>
                        <td className="text-center font-mono text-xs font-bold">
                          {r2 ? (r2.score === -1 ? <span className="text-destructive">{t('ratings.nb')}</span> : r2.score) : <span className="text-muted-foreground/30">—</span>}
                        </td>
                        <td className="text-center font-bold text-foreground">{avg(s.id)}</td>
                        <td className={`text-xs ${st.cls}`}>{st.text}</td>
                        <td>
                          <div className="flex items-center gap-1.5">
                            <Input
                              type="number" min={-1} max={100} step="0.5"
                              disabled={isAnyLocked}
                              value={scores[s.id] ?? ""}
                              onChange={(e) => setScores({ ...scores, [s.id]: e.target.value })}
                              className="w-16 h-9 text-center font-bold bg-background focus:ring-primary transition-shadow"
                            />
                            <button
                              disabled={isAnyLocked}
                              onClick={() => setScores({ ...scores, [s.id]: "-1" })}
                              className={`h-9 px-2 rounded-lg text-xs font-bold border transition-colors ${
                                scores[s.id] === "-1"
                                  ? "bg-destructive text-destructive-foreground border-destructive"
                                  : "bg-background border-border text-muted-foreground hover:border-destructive/50 hover:text-destructive"
                              } disabled:opacity-40`}
                            >{t('ratings.nb')}</button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </PremiumCard>
      ) : (
        <PremiumCard className="py-12 text-center text-sm text-muted-foreground">
          {t('ratings.selectBoth')}
        </PremiumCard>
      )}

      {/* Formula */}
      <p className="text-xs text-gray-400 px-1">{t('ratings.formula')}</p>
    </div>
  );
}
