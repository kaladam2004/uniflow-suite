import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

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
    <div className="space-y-6 max-w-6xl mx-auto animate-in fade-in duration-500">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Users className="h-6 w-6 text-primary" />
          <div>
            <h1 className="smart-page-h1">{group?.name ?? "Гурӯҳи ман"}</h1>
            <p className="smart-page-subtitle">{group?.faculty?.name_tg}</p>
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
        <PremiumCard className="p-4 border-none shadow-sm text-center">
          <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold">Донишҷӯён</p>
          <p className="text-3xl font-black mt-1 text-foreground">{students.length}</p>
        </PremiumCard>
        <PremiumCard className={`p-4 border-none shadow-sm text-center ${verified === students.length ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}>
          <p className="text-[10px] uppercase tracking-widest font-bold opacity-80">Шартнома</p>
          <p className="text-3xl font-black mt-1">{verified} / {students.length}</p>
        </PremiumCard>
        <PremiumCard className={`p-4 border-none shadow-sm text-center ${nbCount > 0 ? "bg-destructive/10 text-destructive" : ""}`}>
          <p className="text-[10px] uppercase tracking-widest font-bold opacity-80">НБ</p>
          <p className={`text-3xl font-black mt-1 ${nbCount > 0 ? "text-destructive" : ""}`}>{nbCount}</p>
        </PremiumCard>
        <PremiumCard className={`p-4 border-none shadow-sm text-center ${highRisk > 0 ? "bg-orange-50 text-orange-900" : ""}`}>
          <p className="text-[10px] uppercase tracking-widest font-bold opacity-80">Хавфи баланд</p>
          <p className={`text-3xl font-black mt-1 ${highRisk > 0 ? "text-orange-600" : ""}`}>{highRisk}</p>
        </PremiumCard>
      </div>

      <Tabs defaultValue="students">
        <TabsList>
          <TabsTrigger value="students"><Users className="h-3.5 w-3.5 mr-1" />Донишҷӯён</TabsTrigger>
          <TabsTrigger value="nb"><AlertTriangle className="h-3.5 w-3.5 mr-1" />НБ</TabsTrigger>
          <TabsTrigger value="contracts"><FileCheck className="h-3.5 w-3.5 mr-1" />Шартномаҳо</TabsTrigger>
          <TabsTrigger value="risk"><TrendingUp className="h-3.5 w-3.5 mr-1" />Хавф</TabsTrigger>
        </TabsList>

        <TabsContent value="students" className="mt-4">
          <PremiumCard className="p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="smart-table w-full">
                <thead>
                  <tr>
                    <th>Донишҷӯ</th>
                    <th>ID</th>
                    <th>Иштирок</th>
                    <th>НБ</th>
                    <th>Шартнома</th>
                    <th>Хавф</th>
                  </tr>
                </thead>
                <tbody>
                  {studentStats.map(s => (
                    <tr key={s.id} className="hover:bg-muted/30 transition-colors">
                      <td>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8 shadow-sm">
                            <AvatarFallback className="text-xs font-bold bg-primary/10 text-primary">{initials(s.profile?.first_name, s.profile?.last_name)}</AvatarFallback>
                          </Avatar>
                          <span className="text-sm font-bold text-foreground">{s.profile?.last_name} {s.profile?.first_name}</span>
                        </div>
                      </td>
                      <td className="font-mono text-xs text-muted-foreground">{s.student_id_number}</td>
                      <td>
                        {s.pct !== null ? (
                          <div className="flex items-center gap-2">
                            <Progress value={s.pct} className="h-1.5 w-16" />
                            <span className={`text-xs font-black ${s.pct < 50 ? "text-destructive" : s.pct < 75 ? "text-amber-600" : "text-emerald-600"}`}>{s.pct}%</span>
                          </div>
                        ) : <span className="text-xs text-muted-foreground/50">—</span>}
                      </td>
                      <td>
                        {s.nb.length > 0 ? <Badge variant="destructive" className="text-[10px] font-bold tracking-widest uppercase">{s.nb.length} фан</Badge> : <Badge variant="secondary" className="text-[10px] font-bold tracking-widest uppercase opacity-50">—</Badge>}
                      </td>
                      <td>
                        <Badge variant={s.contract?.status === "verified" ? "default" : s.contract?.status === "rejected" ? "destructive" : "secondary"} className="text-[10px] font-bold">
                          {s.contract?.status === "verified" ? "✓" : s.contract?.status === "rejected" ? "✗" : s.contract ? "…" : "—"}
                        </Badge>
                      </td>
                      <td>
                        {s.risk ? <span className={`text-[10px] font-black uppercase tracking-widest ${riskColor[s.risk.risk_level] ?? ""}`}>{s.risk.risk_level}</span> : <span className="text-xs text-muted-foreground/50">—</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </PremiumCard>
        </TabsContent>

        <TabsContent value="nb" className="mt-4">
          <PremiumCard className="p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="smart-table w-full">
                <thead>
                  <tr>
                    <th>Донишҷӯ</th>
                    <th>Фан</th>
                    <th>Ғоибӣ</th>
                  </tr>
                </thead>
                <tbody>
                  {nbRecords.length === 0 ? <tr><td colSpan={3} className="text-center py-6 text-muted-foreground font-medium">НБ нест</td></tr>
                  : nbRecords.map((nb: any, i: number) => {
                    const st = students.find(s => s.id === nb.student_id);
                    return (
                      <tr key={i} className="hover:bg-muted/30 transition-colors">
                        <td className="font-bold text-foreground">{st?.profile?.last_name} {st?.profile?.first_name}</td>
                        <td className="text-sm font-medium text-muted-foreground">{nb.subject?.name_tg}</td>
                        <td><Badge variant="destructive" className="text-[10px] font-bold tracking-widest uppercase">{nb.absence_count} дарс</Badge></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </PremiumCard>
        </TabsContent>

        <TabsContent value="contracts" className="mt-4">
          <PremiumCard className="p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="smart-table w-full">
                <thead>
                  <tr>
                    <th>Донишҷӯ</th>
                    <th>Ҳолат</th>
                  </tr>
                </thead>
                <tbody>
                  {studentStats.map(s => (
                    <tr key={s.id} className="hover:bg-muted/30 transition-colors">
                      <td className="font-bold text-foreground">{s.profile?.last_name} {s.profile?.first_name}</td>
                      <td>
                        <Badge variant={s.contract?.status === "verified" ? "default" : s.contract?.status === "rejected" ? "destructive" : "secondary"} className="text-[10px] uppercase font-bold tracking-widest">
                          {s.contract?.status === "verified" ? "Тасдиқ" : s.contract?.status === "rejected" ? "Рад" : s.contract?.status === "submitted" ? "Дар коркард" : "Ирсол нашуд"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </PremiumCard>
        </TabsContent>

        <TabsContent value="risk" className="mt-4">
          <PremiumCard className="p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="smart-table w-full">
                <thead>
                  <tr>
                    <th>Донишҷӯ</th>
                    <th>Сатҳи хавф</th>
                    <th>Хол</th>
                  </tr>
                </thead>
                <tbody>
                  {studentStats.sort((a, b) => (b.risk?.composite_score ?? 0) - (a.risk?.composite_score ?? 0)).map(s => (
                    <tr key={s.id} className="hover:bg-muted/30 transition-colors">
                      <td className="font-bold text-foreground">{s.profile?.last_name} {s.profile?.first_name}</td>
                      <td>
                        {s.risk ? <span className={`text-[10px] font-black uppercase tracking-widest ${riskColor[s.risk.risk_level] ?? ""}`}>{s.risk.risk_level}</span> : <span className="text-muted-foreground text-sm opacity-50">—</span>}
                      </td>
                      <td className="text-xs font-mono font-medium">{s.risk?.composite_score?.toFixed(1) ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </PremiumCard>
        </TabsContent>
      </Tabs>
    </div>
  );
}
