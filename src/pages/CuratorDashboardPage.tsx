import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Users, TrendingUp, AlertTriangle, FileCheck, GraduationCap, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { initials } from "@/lib/utils";

export default function CuratorDashboardPage() {
  const { user } = useAuth();

  // ── curator's group ────────────────────────────────────────
  const { data: curatorRole } = useQuery({
    queryKey: ["curator-role", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("user_roles").select("group_id, faculty_id").eq("user_id", user!.id).eq("role", "curator").is("revoked_at", null).maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  const { data: group } = useQuery({
    queryKey: ["curator-group", curatorRole?.group_id],
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("*, faculty:faculties(name_tg)").eq("id", curatorRole!.group_id!).maybeSingle();
      return data;
    },
    enabled: !!curatorRole?.group_id,
  });

  const { data: students = [] } = useQuery({
    queryKey: ["curator-students", curatorRole?.group_id],
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select(`
          id, student_id_number, status, course,
          profile:profiles!students_profile_fkey(first_name, last_name, email, phone)
        `)
        .eq("group_id", curatorRole!.group_id!)
        .is("deleted_at", null)
        .order("created_at");
      return data ?? [];
    },
    enabled: !!curatorRole?.group_id,
  });

  const { data: attendance = [] } = useQuery({
    queryKey: ["curator-att", curatorRole?.group_id],
    queryFn: async () => {
      if (!students.length) return [];
      const ids = students.map(s => s.id);
      const { data } = await supabase.from("attendance").select("student_id, status").in("student_id", ids);
      return data ?? [];
    },
    enabled: students.length > 0,
  });

  const { data: nbRecords = [] } = useQuery({
    queryKey: ["curator-nb", curatorRole?.group_id],
    queryFn: async () => {
      if (!students.length) return [];
      const ids = students.map(s => s.id);
      const { data } = await supabase.from("nb_records").select("student_id, subject:subjects(name_tg), absence_count").in("student_id", ids).eq("is_nb", true);
      return data ?? [];
    },
    enabled: students.length > 0,
  });

  const { data: contracts = [] } = useQuery({
    queryKey: ["curator-contracts", curatorRole?.group_id],
    queryFn: async () => {
      if (!students.length) return [];
      const ids = students.map(s => s.id);
      const { data } = await supabase.from("student_contracts").select("student_id, status").in("student_id", ids);
      return data ?? [];
    },
    enabled: students.length > 0,
  });

  const { data: riskScores = [] } = useQuery({
    queryKey: ["curator-risks", curatorRole?.group_id],
    queryFn: async () => {
      if (!students.length) return [];
      const ids = students.map(s => s.id);
      const { data } = await supabase.from("risk_scores").select("student_id, risk_level, composite_score").in("student_id", ids);
      return data ?? [];
    },
    enabled: students.length > 0,
  });

  // ── per-student stats ──────────────────────────────────────
  const studentStats = students.map(s => {
    const att = attendance.filter(a => a.student_id === s.id);
    const present = att.filter(a => a.status === "present").length;
    const pct = att.length > 0 ? Math.round(present / att.length * 100) : null;
    const nb = nbRecords.filter(n => n.student_id === s.id);
    const contract = contracts.find(c => c.student_id === s.id);
    const risk = riskScores.find(r => r.student_id === s.id);
    return { ...s, pct, nb, contract, risk };
  });

  const verified  = contracts.filter(c => c.status === "verified").length;
  const highRisk  = riskScores.filter(r => r.risk_level === "high" || r.risk_level === "critical").length;
  const nbCount   = [...new Set(nbRecords.map(n => n.student_id))].length;

  const riskColor: Record<string, string> = {
    low: "text-green-600", medium: "text-yellow-600", high: "text-orange-600", critical: "text-red-600",
  };

  if (!curatorRole?.group_id) {
    return (
      <div className="p-6 text-center text-muted-foreground">
        <GraduationCap className="h-12 w-12 mx-auto mb-3 opacity-30" />
        <p>Шумо ба ягон гурӯҳ куратор таъин нашудаед.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Users className="h-6 w-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">{group?.name ?? "Гурӯҳи ман"}</h1>
            <p className="text-sm text-muted-foreground">{group?.faculty?.name_tg}</p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            const rows = [["Ному насаб", "Иштирок %", "Шартнома", "Хавф"]];
            studentStats.forEach(s => {
              rows.push([
                [s.profile?.last_name, s.profile?.first_name].filter(Boolean).join(" "),
                s.pct !== null ? `${s.pct}%` : "—",
                s.contract?.status ?? "—",
                s.risk?.risk_level ?? "—",
              ]);
            });
            const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(",")).join("\n");
            const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a"); a.href = url; a.download = `${group?.name ?? "guruh"}.csv`; a.click();
            URL.revokeObjectURL(url);
          }}
        >
          <Download className="h-4 w-4 mr-1" />
          CSV гузориш
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Донишҷӯён</p>
            <p className="text-3xl font-bold mt-1">{students.length}</p>
          </CardContent>
        </Card>
        <Card className={verified === students.length ? "border-green-300 dark:border-green-700" : "border-yellow-300 dark:border-yellow-700"}>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Шартнома</p>
            <p className="text-3xl font-bold mt-1">{verified} / {students.length}</p>
          </CardContent>
        </Card>
        <Card className={nbCount > 0 ? "border-red-300 dark:border-red-700" : ""}>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">НБ</p>
            <p className={`text-3xl font-bold mt-1 ${nbCount > 0 ? "text-destructive" : ""}`}>{nbCount}</p>
          </CardContent>
        </Card>
        <Card className={highRisk > 0 ? "border-orange-300 dark:border-orange-700" : ""}>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Хавфи баланд</p>
            <p className={`text-3xl font-bold mt-1 ${highRisk > 0 ? "text-orange-600" : ""}`}>{highRisk}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="students">
        <TabsList>
          <TabsTrigger value="students"><Users className="h-3.5 w-3.5 mr-1" />Донишҷӯён</TabsTrigger>
          <TabsTrigger value="nb"><AlertTriangle className="h-3.5 w-3.5 mr-1" />НБ</TabsTrigger>
          <TabsTrigger value="contracts"><FileCheck className="h-3.5 w-3.5 mr-1" />Шартномаҳо</TabsTrigger>
          <TabsTrigger value="risk"><TrendingUp className="h-3.5 w-3.5 mr-1" />Хавф</TabsTrigger>
        </TabsList>

        <TabsContent value="students">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Донишҷӯ</TableHead>
                  <TableHead>ID</TableHead>
                  <TableHead>Иштирок</TableHead>
                  <TableHead>НБ</TableHead>
                  <TableHead>Шартнома</TableHead>
                  <TableHead>Хавф</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {studentStats.map(s => (
                  <TableRow key={s.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Avatar className="h-7 w-7">
                          <AvatarFallback className="text-xs bg-primary/10">{initials(s.profile?.first_name, s.profile?.last_name)}</AvatarFallback>
                        </Avatar>
                        <span className="text-sm font-medium">{s.profile?.last_name} {s.profile?.first_name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{s.student_id_number}</TableCell>
                    <TableCell>
                      {s.pct !== null ? (
                        <div className="flex items-center gap-2">
                          <Progress value={s.pct} className="h-1.5 w-16" />
                          <span className={`text-xs font-medium ${s.pct < 50 ? "text-red-600" : s.pct < 75 ? "text-yellow-600" : "text-green-600"}`}>{s.pct}%</span>
                        </div>
                      ) : <span className="text-xs text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell>
                      {s.nb.length > 0 ? <Badge variant="destructive" className="text-xs">{s.nb.length} фан</Badge> : <Badge variant="secondary" className="text-xs">—</Badge>}
                    </TableCell>
                    <TableCell>
                      <Badge variant={s.contract?.status === "verified" ? "default" : s.contract?.status === "rejected" ? "destructive" : "secondary"} className="text-xs">
                        {s.contract?.status === "verified" ? "✓" : s.contract?.status === "rejected" ? "✗" : s.contract ? "…" : "—"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {s.risk ? <span className={`text-xs font-medium ${riskColor[s.risk.risk_level] ?? ""}`}>{s.risk.risk_level}</span> : <span className="text-xs text-muted-foreground">—</span>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="nb">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Донишҷӯ</TableHead>
                  <TableHead>Фан</TableHead>
                  <TableHead>Ғоибӣ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {nbRecords.length === 0 ? <TableRow><TableCell colSpan={3} className="text-center py-6 text-muted-foreground">НБ нест</TableCell></TableRow>
                : nbRecords.map((nb: any, i: number) => {
                  const st = students.find(s => s.id === nb.student_id);
                  return (
                    <TableRow key={i}>
                      <TableCell className="font-medium text-sm">{st?.profile?.last_name} {st?.profile?.first_name}</TableCell>
                      <TableCell className="text-sm">{nb.subject?.name_tg}</TableCell>
                      <TableCell><Badge variant="destructive" className="text-xs">{nb.absence_count} дарс</Badge></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="contracts">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Донишҷӯ</TableHead>
                  <TableHead>Ҳолат</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {studentStats.map(s => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium text-sm">{s.profile?.last_name} {s.profile?.first_name}</TableCell>
                    <TableCell>
                      <Badge variant={s.contract?.status === "verified" ? "default" : s.contract?.status === "rejected" ? "destructive" : "secondary"} className="text-xs">
                        {s.contract?.status === "verified" ? "Тасдиқ" : s.contract?.status === "rejected" ? "Рад" : s.contract?.status === "submitted" ? "Дар коркард" : "Ирсол нашуд"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="risk">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Донишҷӯ</TableHead>
                  <TableHead>Сатҳи хавф</TableHead>
                  <TableHead>Хол</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {studentStats.sort((a, b) => (b.risk?.composite_score ?? 0) - (a.risk?.composite_score ?? 0)).map(s => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium text-sm">{s.profile?.last_name} {s.profile?.first_name}</TableCell>
                    <TableCell>
                      {s.risk ? <span className={`text-sm font-medium ${riskColor[s.risk.risk_level] ?? ""}`}>{s.risk.risk_level}</span> : <span className="text-muted-foreground text-sm">—</span>}
                    </TableCell>
                    <TableCell className="text-sm">{s.risk?.composite_score?.toFixed(1) ?? "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
