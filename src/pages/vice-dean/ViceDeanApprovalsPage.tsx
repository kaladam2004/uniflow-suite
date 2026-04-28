import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Check, X, FileText, TrendingUp, FileCheck } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function ViceDeanApprovalsPage() {
  const { roles } = useAuth();
  const qc = useQueryClient();
  const facultyId = roles.find((r) => r.role === "vice_dean")?.faculty_id;
  const [activeTab, setActiveTab] = useState("contracts");

  // ── Contracts ──────────────────────────────────────────────
  const { data: contracts = [], isLoading: loadingContracts } = useQuery({
    queryKey: ["vd-approvals-contracts", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data } = await supabase
        .from("student_contracts")
        .select(`
          id, amount, contract_number, file_url, created_at, 
          student:students!inner(
            faculty_id, 
            profile:profiles!students_profile_fkey(first_name, last_name), 
            group:groups(name)
          )
        `)
        .eq("student.faculty_id", facultyId!)
        .eq("status", "submitted")
        .order("created_at", { ascending: false });
      return (data ?? []) as any[];
    },
  });

  const approveContract = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "verified" | "rejected" }) => {
      const { error } = await supabase.from("student_contracts").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ["vd-approvals-contracts"] });
      toast.success(variables.status === "verified" ? "Тасдиқ шуд" : "Рад карда шуд");
    },
    onError: (err: any) => toast.error(err.message),
  });

  // ── Ratings ────────────────────────────────────────────────
  const { data: ratings = [], isLoading: loadingRatings } = useQuery({
    queryKey: ["vd-approvals-ratings", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      // Find ratings that are NOT locked
      const { data } = await supabase
        .from("ratings")
        .select(`
          id, score, kind, created_at,
          student:students!inner(
            faculty_id, 
            profile:profiles!students_profile_fkey(first_name, last_name), 
            group:groups(name)
          ),
          subject:subjects(name_tg)
        `)
        .eq("student.faculty_id", facultyId!)
        .eq("is_locked", false)
        .order("created_at", { ascending: false });
      return (data ?? []) as any[];
    },
  });

  const approveRating = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("ratings").update({ is_locked: true, locked_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["vd-approvals-ratings"] });
      toast.success("Рейтинг тасдиқ шуд");
    },
    onError: (err: any) => toast.error(err.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <FileCheck className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Тасдиқҳои интизорӣ</h1>
      </div>

      <Tabs defaultValue="contracts" onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-2 max-w-[400px]">
          <TabsTrigger value="contracts">Шартномаҳо</TabsTrigger>
          <TabsTrigger value="ratings">Рейтингҳо</TabsTrigger>
        </TabsList>

        <TabsContent value="contracts" className="mt-4">
          <SmartCard title={`Шартномаҳои интизорӣ (${contracts.length})`} number="01">
            <SmartTable
              rows={contracts}
              rowKey={(r) => r.id}
              emptyMessage={loadingContracts ? "Боргузорӣ…" : "Тасдиқи интизорӣ нест"}
              columns={[
                { key: "num", header: "№", render: (r) => <span className="font-mono text-xs">{r.contract_number ?? "—"}</span>, width: "100px" },
                { 
                  key: "name", 
                  header: "Донишҷӯ", 
                  render: (r) => <span className="font-medium">{r.student?.profile?.last_name} {r.student?.profile?.first_name}</span> 
                },
                { key: "group", header: "Гурӯҳ", render: (r) => r.student?.group?.name ?? "—", width: "100px" },
                { key: "amt", header: "Маблағ", render: (r) => Number(r.amount).toLocaleString(), numeric: true, width: "120px" },
                {
                  key: "file",
                  header: "Файл",
                  width: "60px",
                  render: (r) =>
                    r.file_url ? (
                      <a href={r.file_url} target="_blank" rel="noreferrer" className="text-primary hover:opacity-70 transition-opacity">
                        <FileText className="h-4 w-4" />
                      </a>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    ),
                },
                {
                  key: "actions",
                  header: "Амал",
                  width: "180px",
                  render: (r) => (
                    <div className="flex gap-2">
                      <Button 
                        size="sm" 
                        className="h-7 px-3 text-[10px] uppercase font-bold" 
                        onClick={() => approveContract.mutate({ id: r.id, status: "verified" })}
                        disabled={approveContract.isPending}
                      >
                        Тасдиқ
                      </Button>
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="h-7 px-3 text-[10px] uppercase font-bold text-red-500 hover:text-red-600"
                        onClick={() => approveContract.mutate({ id: r.id, status: "rejected" })}
                        disabled={approveContract.isPending}
                      >
                        Рад
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          </SmartCard>
        </TabsContent>

        <TabsContent value="ratings" className="mt-4">
          <SmartCard title={`Рейтингҳои интизорӣ (${ratings.length})`} number="02">
            <SmartTable
              rows={ratings}
              rowKey={(r) => r.id}
              emptyMessage={loadingRatings ? "Боргузорӣ…" : "Рейтинги интизорӣ нест"}
              columns={[
                { 
                  key: "name", 
                  header: "Донишҷӯ", 
                  render: (r) => <span className="font-medium">{r.student?.profile?.last_name} {r.student?.profile?.first_name}</span> 
                },
                { key: "group", header: "Гурӯҳ", render: (r) => r.student?.group?.name ?? "—", width: "100px" },
                { key: "subject", header: "Фан", render: (r) => r.subject?.name_tg ?? "—" },
                { 
                  key: "kind", 
                  header: "Навъ", 
                  width: "80px",
                  render: (r) => <SmartBadge variant="violet">{r.kind}</SmartBadge> 
                },
                { 
                  key: "score", 
                  header: "Хол", 
                  width: "80px",
                  render: (r) => <span className="font-bold">{r.score}</span> 
                },
                {
                  key: "actions",
                  header: "Амал",
                  width: "120px",
                  render: (r) => (
                    <Button 
                      size="sm" 
                      className="h-7 px-3 text-[10px] uppercase font-bold" 
                      onClick={() => approveRating.mutate(r.id)}
                      disabled={approveRating.isPending}
                    >
                      Тасдиқ
                    </Button>
                  ),
                },
              ]}
            />
          </SmartCard>
        </TabsContent>
      </Tabs>
    </div>
  );
}
