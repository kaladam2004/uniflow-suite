import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Users, TrendingUp, GraduationCap, CalendarDays, FileCheck, ScrollText, AlertTriangle, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProgressReportPrint } from "@/components/smart/ProgressReportPrint";

const gradeColor: Record<string, string> = {
  A: "bg-green-100 text-green-800", B: "bg-blue-100 text-blue-800",
  C: "bg-yellow-100 text-yellow-800", D: "bg-orange-100 text-orange-800", F: "bg-red-100 text-red-800",
};

function StudentCard({ student, isSelected, onClick }: { student: any; isSelected: boolean; onClick: () => void }) {
  const initials = `${student.profile?.first_name?.[0] ?? ""}${student.profile?.last_name?.[0] ?? ""}`.toUpperCase();
  return (
    <button onClick={onClick} className={`flex items-center gap-3 p-3 rounded-lg border w-full text-left transition-colors ${isSelected ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}>
      <Avatar className="h-10 w-10">
        <AvatarFallback className="bg-primary text-primary-foreground text-sm">{initials}</AvatarFallback>
      </Avatar>
      <div>
        <p className="font-medium text-sm">{student.profile?.last_name} {student.profile?.first_name}</p>
        <p className="text-xs text-muted-foreground">{student.group?.name} • {student.course}-курс</p>
      </div>
    </button>
  );
}

export default function ParentPortalPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [isPrinting, setIsPrinting] = useState(false);

  // ── parent profile ─────────────────────────────────────────
  const { data: parentProfile } = useQuery({
    queryKey: ["parent-profile", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("parent_profiles").select("id").eq("user_id", user!.id).maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  // ── linked children ────────────────────────────────────────
  const { data: children = [] } = useQuery({
    queryKey: ["parent-children", parentProfile?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("parent_students")
        .select(`
          student:students(
            id, student_id_number, course,
            profile:profiles!students_profile_fkey(first_name, last_name, email),
            group:groups(name), faculty:faculties(name_tg)
          )
        `)
        .eq("parent_id", parentProfile!.id);
      return (data ?? []).map(d => d.student).filter(Boolean);
    },
    enabled: !!parentProfile,
  });

  const student = children.find(c => c?.id === selectedStudentId) ?? children[0];

  useEffect(() => {
    if (children.length > 0 && !selectedStudentId) setSelectedStudentId(children[0]?.id ?? null);
  }, [children]);

  // ── student data ───────────────────────────────────────────
  const { data: attendance = [] } = useQuery({
    queryKey: ["parent-att", student?.id],
    queryFn: async () => {
      const { data } = await supabase.from("attendance").select("status").eq("student_id", student!.id);
      return data ?? [];
    },
    enabled: !!student?.id,
  });

  const { data: ratings = [] } = useQuery({
    queryKey: ["parent-ratings", student?.id],
    queryFn: async () => {
      const { data } = await supabase.from("ratings").select("*, subject:subjects(name_tg)").eq("student_id", student!.id);
      return data ?? [];
    },
    enabled: !!student?.id,
  });

  const { data: results = [] } = useQuery({
    queryKey: ["parent-results", student?.id],
    queryFn: async () => {
      const { data } = await supabase.from("final_results").select("*, subject:subjects(name_tg)").eq("student_id", student!.id).order("created_at", { ascending: false });
      return data ?? [];
    },
    enabled: !!student?.id,
  });

  const { data: contract } = useQuery({
    queryKey: ["parent-contract", student?.id],
    queryFn: async () => {
      const { data } = await supabase.from("student_contracts").select("*").eq("student_id", student!.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
      return data;
    },
    enabled: !!student?.id,
  });

  const { data: nbRecords = [] } = useQuery({
    queryKey: ["parent-nb", student?.id],
    queryFn: async () => {
      const { data } = await supabase.from("nb_records").select("*, subject:subjects(name_tg)").eq("student_id", student!.id).eq("is_nb", true);
      return data ?? [];
    },
    enabled: !!student?.id,
  });

  const present  = attendance.filter(a => a.status === "present").length;
  const total    = attendance.length;
  const pct      = total > 0 ? Math.round(present / total * 100) : 0;
  const passed   = results.filter(r => r.is_passed).length;
  const failed   = results.filter(r => r.is_passed === false).length;

  if (!parentProfile && children.length === 0) {
    return (
      <div className="text-center text-muted-foreground py-12">
        <Users className="h-12 w-12 mx-auto mb-3 opacity-30" />
        <p>{t("parentPortal.noChild")}</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Users className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">{t("parentPortal.title")}</h1>
        </div>
        {student && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsPrinting(!isPrinting)}
              className={isPrinting ? "bg-slate-100" : ""}
            >
              <FileCheck className="h-4 w-4 mr-1" />
              {isPrinting ? "Баргаштан" : "Гузориши PDF"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const rows = [["Фан", "Навъ", "Бал", "Сана"]];
                (ratings as any[]).forEach(r => {
                  rows.push([r.subject?.name_tg ?? "—", r.kind ?? "—", String(r.score ?? ""), r.created_at ? new Date(r.created_at).toLocaleDateString("ru-RU") : "—"]);
                });
                const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(",")).join("\n");
                const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a"); a.href = url; a.download = "guzorish.csv"; a.click();
                URL.revokeObjectURL(url);
              }}
            >
              <Download className="h-4 w-4 mr-1" />
              CSV
            </Button>
          </div>
        )}
      </div>

      {isPrinting ? (
        <ProgressReportPrint studentId={student!.id} />
      ) : (
        <div className="grid lg:grid-cols-4 gap-6">
        {/* Children list */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground uppercase">{t("parentPortal.children")}</p>
          {children.map(c => c && (
            <StudentCard key={c.id} student={c} isSelected={c.id === selectedStudentId} onClick={() => setSelectedStudentId(c.id)} />
          ))}
        </div>

        {/* Student detail */}
        <div className="lg:col-span-3 space-y-4">
          {!student ? <p className="text-muted-foreground">Донишҷӯ интихоб нашудааст</p> : (
            <>
              {/* Quick stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Card className={pct >= 75 ? "border-green-300 dark:border-green-700" : pct >= 50 ? "border-yellow-300 dark:border-yellow-700" : "border-red-300 dark:border-red-700"}>
                  <CardContent className="p-3">
                    <p className="text-xs text-muted-foreground uppercase tracking-wide">{t("parentPortal.attendanceTab")}</p>
                    <p className="text-2xl font-bold mt-0.5">{pct}%</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-3">
                    <p className="text-xs text-muted-foreground uppercase tracking-wide">{t("common.total")}</p>
                    <p className="text-2xl font-bold mt-0.5">{total}</p>
                  </CardContent>
                </Card>
                <Card className="border-green-300 dark:border-green-700">
                  <CardContent className="p-3">
                    <p className="text-xs text-muted-foreground uppercase tracking-wide">{t("results.passed")}</p>
                    <p className="text-2xl font-bold mt-0.5">{passed}</p>
                  </CardContent>
                </Card>
                <Card className={failed > 0 ? "border-red-300 dark:border-red-700" : ""}>
                  <CardContent className="p-3">
                    <p className="text-xs text-muted-foreground uppercase tracking-wide">{t("results.failed")}</p>
                    <p className="text-2xl font-bold mt-0.5">{failed}</p>
                  </CardContent>
                </Card>
              </div>

              {nbRecords.length > 0 && (
                <Card className="border-red-200 bg-red-50 dark:bg-red-950">
                  <CardContent className="pt-4 space-y-1">
                    <div className="flex items-center gap-2 text-red-700 font-medium text-sm"><AlertTriangle className="h-4 w-4" />{t("parentPortal.nbAlert")}</div>
                    {nbRecords.map((nb: any) => <p key={nb.id} className="text-xs text-red-600">• {nb.subject?.name_tg} — {nb.absence_count} ғоибӣ</p>)}
                  </CardContent>
                </Card>
              )}

              <Tabs defaultValue="ratings">
                <TabsList>
                  <TabsTrigger value="ratings"><TrendingUp className="h-3.5 w-3.5 mr-1" />{t("parentPortal.ratings")}</TabsTrigger>
                  <TabsTrigger value="results"><ScrollText className="h-3.5 w-3.5 mr-1" />{t("parentPortal.results")}</TabsTrigger>
                  <TabsTrigger value="attendance"><CalendarDays className="h-3.5 w-3.5 mr-1" />{t("parentPortal.attendanceTab")}</TabsTrigger>
                  <TabsTrigger value="contract"><FileCheck className="h-3.5 w-3.5 mr-1" />{t("parentPortal.contract")}</TabsTrigger>
                </TabsList>

                <TabsContent value="ratings">
                  <Card><CardContent className="pt-4">
                    {ratings.length === 0 ? <p className="text-muted-foreground text-sm py-2">{t("parentPortal.noRatings")}</p> : (
                      <table className="w-full text-sm">
                        <thead><tr className="border-b text-xs text-muted-foreground uppercase"><th className="text-left py-2">Фан</th><th className="text-center">R1</th><th className="text-center">R2</th></tr></thead>
                        <tbody>
                          {Object.entries(ratings.reduce<Record<string, any>>((a, r) => {
                            if (!a[r.subject_id]) a[r.subject_id] = { name: r.subject?.name_tg };
                            a[r.subject_id][r.kind] = r.score; return a;
                          }, {})).map(([k, row]) => (
                            <tr key={k} className="border-b last:border-0">
                              <td className="py-2">{row.name}</td>
                              <td className="text-center"><Badge variant={row.R1 >= 60 ? "default" : "destructive"} className="text-xs">{row.R1 ?? "—"}</Badge></td>
                              <td className="text-center"><Badge variant={row.R2 >= 60 ? "default" : "destructive"} className="text-xs">{row.R2 ?? "—"}</Badge></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </CardContent></Card>
                </TabsContent>

                <TabsContent value="results">
                  <Card><CardContent className="pt-4">
                    {results.length === 0 ? <p className="text-muted-foreground text-sm py-2">{t("parentPortal.noResults")}</p> : (
                      <table className="w-full text-sm">
                        <thead><tr className="border-b text-xs text-muted-foreground uppercase"><th className="text-left py-2">Фан</th><th className="text-center">Баҳо</th><th className="text-center">Ҳолат</th></tr></thead>
                        <tbody>
                          {results.map(r => (
                            <tr key={r.id} className="border-b last:border-0">
                              <td className="py-2">{r.subject?.name_tg}</td>
                              <td className="text-center">
                                {r.letter_grade ? <span className={`px-2 py-0.5 rounded text-xs font-bold ${gradeColor[r.letter_grade] ?? ""}`}>{r.letter_grade} ({r.numeric_grade})</span> : "—"}
                              </td>
                              <td className="text-center">
                                {r.is_passed === true ? <Badge className="text-xs bg-green-600">✓</Badge> : r.is_passed === false ? <Badge variant="destructive" className="text-xs">✗</Badge> : <Badge variant="secondary" className="text-xs">—</Badge>}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </CardContent></Card>
                </TabsContent>

                <TabsContent value="attendance">
                  <Card><CardContent className="pt-4 space-y-4">
                    <div>
                      <div className="flex justify-between text-sm mb-1"><span>{t("parentPortal.attendancePct")}</span><span className="font-bold">{pct}%</span></div>
                      <Progress value={pct} className="h-3" />
                    </div>
                    <div className="grid grid-cols-3 gap-3 text-center text-sm">
                      <div className="p-3 rounded-lg border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950"><p className="text-xl font-bold text-green-700 dark:text-green-300">{present}</p><p className="text-muted-foreground">{t("parentPortal.present")}</p></div>
                      <div className="p-3 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950"><p className="text-xl font-bold text-red-700 dark:text-red-300">{attendance.filter(a => a.status === "absent").length}</p><p className="text-muted-foreground">{t("parentPortal.absent")}</p></div>
                      <div className="p-3 rounded-lg border border-yellow-200 dark:border-yellow-800 bg-yellow-50 dark:bg-yellow-950"><p className="text-xl font-bold text-yellow-700 dark:text-yellow-300">{attendance.filter(a => a.status === "late").length}</p><p className="text-muted-foreground">{t("parentPortal.late")}</p></div>
                    </div>
                  </CardContent></Card>
                </TabsContent>

                <TabsContent value="contract">
                  <Card><CardContent className="pt-4 space-y-3">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground text-sm">{t("common.status")}</span>
                      <Badge variant={contract?.status === "verified" ? "default" : contract?.status === "rejected" ? "destructive" : "secondary"}>
                        {t(`contractStatus.${contract?.status ?? "not_submitted"}`)}
                      </Badge>
                    </div>
                    {contract?.contract_number && <div className="flex justify-between text-sm"><span className="text-muted-foreground">{t("parentPortal.contractNumber")}</span><span className="font-mono">{contract.contract_number}</span></div>}
                    {contract?.amount && <div className="flex justify-between text-sm"><span className="text-muted-foreground">{t("parentPortal.contractAmount")}</span><span>{contract.amount} {contract.currency}</span></div>}
                    {!contract && <p className="text-sm text-muted-foreground italic">{t("parentPortal.noContract")}</p>}
                  </CardContent></Card>
                </TabsContent>
              </Tabs>
            </>
          )}
          </div>
        </div>
      )}
    </div>
  );
}
