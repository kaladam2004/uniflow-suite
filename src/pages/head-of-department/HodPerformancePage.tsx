import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TrendingUp } from "lucide-react";

export default function HodPerformancePage() {
  const { user } = useAuth();

  const { data: headRole } = useQuery({
    queryKey: ["hod-role-perf", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("user_roles").select("department_id").eq("user_id", user!.id).eq("role", "head_of_department").is("revoked_at", null).maybeSingle();
      return data;
    },
  });

  const { data: rows = [] } = useQuery({
    queryKey: ["hod-perf", headRole?.department_id],
    enabled: !!headRole?.department_id,
    queryFn: async () => {
      const { data: teachers } = await supabase.from("teacher_profiles").select("user_id, profile:profiles(first_name, last_name)").eq("department_id", headRole!.department_id!);
      if (!teachers?.length) return [];
      const ids = teachers.map((t: any) => t.user_id);
      const { data: results } = await (supabase as any).from("final_results").select("teacher_id, numeric_grade, letter_grade").in("teacher_id", ids);
      return teachers.map((t: any) => {
        const tr = (results || []).filter((r: any) => r.teacher_id === t.user_id);
        const avg = tr.length ? (tr.reduce((a, r: any) => a + (r.numeric_grade || 0), 0) / tr.length) : 0;
        const passed = tr.filter((r: any) => (r.numeric_grade || 0) >= 50).length;
        return {
          name: `${t.profile?.last_name ?? ""} ${t.profile?.first_name ?? ""}`.trim(),
          total: tr.length,
          avg: avg.toFixed(1),
          passRate: tr.length ? Math.round((passed / tr.length) * 100) : 0,
        };
      });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <TrendingUp className="h-5 w-5 text-primary" />
        <h2 className="text-xl font-bold">Натиҷаҳо аз рӯи омӯзгорон</h2>
      </div>
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Омӯзгор</TableHead>
              <TableHead className="text-center">Шумораи баҳо</TableHead>
              <TableHead className="text-center">Миёна</TableHead>
              <TableHead className="text-center">% муваффақият</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow><TableCell colSpan={4} className="text-center py-6 text-muted-foreground">Маълумот нест</TableCell></TableRow>
            ) : (rows as any[]).map((r, i) => (
              <TableRow key={i}>
                <TableCell className="font-medium text-sm">{r.name || "—"}</TableCell>
                <TableCell className="text-center text-sm">{r.total}</TableCell>
                <TableCell className="text-center"><Badge variant="outline">{r.avg}</Badge></TableCell>
                <TableCell className="text-center"><Badge className={r.passRate >= 80 ? "bg-green-600" : r.passRate >= 60 ? "bg-amber-600" : "bg-red-600"}>{r.passRate}%</Badge></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
