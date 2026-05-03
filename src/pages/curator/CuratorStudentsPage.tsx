import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Users, Search, ArrowRight } from "lucide-react";
import { initials } from "@/lib/utils";
import { useState, useMemo } from "react";
import { useCuratorGroup } from "./useCuratorGroup";

export default function CuratorStudentsPage() {
  const { groupId, group, loading } = useCuratorGroup();
  const [q, setQ] = useState("");

  const { data: students = [], isLoading } = useQuery({
    queryKey: ["curator-students-full", groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select(`
          id, student_id_number, status, course, funding_type,
          profile:profiles!students_profile_fkey(first_name, last_name, email, phone, avatar_url)
        `)
        .eq("group_id", groupId!)
        .is("deleted_at", null)
        .order("created_at");
      return (data ?? []) as any[];
    },
  });

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return students;
    return students.filter((s) => {
      const name = `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""}`.toLowerCase();
      return name.includes(term) || (s.student_id_number ?? "").toLowerCase().includes(term);
    });
  }, [students, q]);

  if (loading) return <div className="p-8 text-sm text-muted-foreground">Боргузорӣ...</div>;
  if (!groupId) {
    return (
      <div className="max-w-md mx-auto py-16 text-center">
        <Users className="h-12 w-12 mx-auto mb-3 text-muted-foreground/40" />
        <p className="text-sm text-muted-foreground">Шумо ба ягон гурӯҳ куратор таъин нашудаед.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Users className="h-6 w-6 text-primary" />
            Донишҷӯёни {group?.name}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Ҳамагӣ: {students.length} донишҷӯ · Курси {group?.course}
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Ҷустуҷӯ..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">#</TableHead>
              <TableHead>Донишҷӯ</TableHead>
              <TableHead>ID рақам</TableHead>
              <TableHead>Тамос</TableHead>
              <TableHead>Маблағгузорӣ</TableHead>
              <TableHead>Ҳолат</TableHead>
              <TableHead className="text-right">Амал</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Боркунӣ...</TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Маълумот нест</TableCell></TableRow>
            ) : (
              filtered.map((s, i) => (
                <TableRow key={s.id} className="hover:bg-muted/40">
                  <TableCell className="text-muted-foreground text-xs">{i + 1}</TableCell>
                  <TableCell>
                    <Link to={`/shared/students/${s.id}`} className="flex items-center gap-3 group">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                          {initials(s.profile?.first_name, s.profile?.last_name)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="font-medium text-sm group-hover:text-primary transition-colors">
                        {s.profile?.last_name} {s.profile?.first_name}
                      </span>
                    </Link>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{s.student_id_number ?? "—"}</TableCell>
                  <TableCell>
                    <div className="text-xs">
                      {s.profile?.email && <div className="truncate max-w-[180px]">{s.profile.email}</div>}
                      {s.profile?.phone && <div className="text-muted-foreground">{s.profile.phone}</div>}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs">
                      {s.funding_type === "budget" ? "Буҷетӣ" : s.funding_type === "contract" ? "Шартномавӣ" : "—"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={s.status === "active" ? "default" : s.status === "expelled" ? "destructive" : "secondary"} className="text-[10px]">
                      {s.status === "active" ? "Фаъол" : s.status === "expelled" ? "Хориҷ" : s.status === "academic_leave" ? "Декрет" : s.status ?? "—"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Link to={`/shared/students/${s.id}`} className="inline-flex items-center text-primary text-xs font-medium hover:underline">
                      Дидан <ArrowRight className="h-3 w-3 ml-1" />
                    </Link>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
