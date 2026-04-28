import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const STATUS_OPTIONS = [
  { value: "", label: "Ҳама" },
  { value: "active", label: "Фаъол" },
  { value: "graduated", label: "Хатмкарда" },
  { value: "expelled", label: "Ихроҷшуда" },
  { value: "inactive", label: "Ғайрифаъол" },
];

export default function RegistrarAdmissionPage() {
  const [statusFilter, setStatusFilter] = useState("");

  const { data: students = [], isLoading } = useQuery({
    queryKey: ["registrar-students", statusFilter],
    queryFn: async () => {
      let q = supabase
        .from("students")
        .select(
          "id, student_id_number, course, status, created_at, profile:profiles(first_name, last_name), group:groups(name), faculty:faculties(name_tg)"
        )
        .order("created_at", { ascending: false });
      if (statusFilter) q = q.eq("status", statusFilter);
      const { data } = await q;
      return data ?? [];
    },
  });

  const statusLabel = (s: string) => {
    if (s === "active") return "Фаъол";
    if (s === "graduated") return "Хатмкарда";
    if (s === "expelled") return "Ихроҷшуда";
    if (s === "inactive") return "Ғайрифаъол";
    return s;
  };

  const statusVariant = (s: string): "default" | "secondary" | "destructive" | "outline" => {
    if (s === "active") return "default";
    if (s === "graduated") return "secondary";
    if (s === "expelled") return "destructive";
    return "outline";
  };

  const total = (students as any[]).length;
  const active = (students as any[]).filter((s) => s.status === "active").length;
  const graduated = (students as any[]).filter((s) => s.status === "graduated").length;
  const expelled = (students as any[]).filter((s) => s.status === "expelled").length;

  return (
    <div className="p-6 space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Дафтари сабт · Қабул</p>
        <h1 className="text-2xl font-bold">Рӯйхати донишҷӯён</h1>
        <p className="text-muted-foreground">Ҳамаи донишҷӯёни бақайдгирифташуда</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Ҳама</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{total}</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Фаъол</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold text-green-600">{active}</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Хатмкарда</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold text-blue-600">{graduated}</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Ихроҷшуда</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold text-red-600">{expelled}</p></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <CardTitle>Донишҷӯён</CardTitle>
            <div className="flex gap-2 flex-wrap">
              {STATUS_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  onClick={() => setStatusFilter(o.value)}
                  className={`px-3 py-1 rounded-full text-sm border transition-colors ${
                    statusFilter === o.value
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border hover:bg-muted"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground">Боргузорӣ...</p>
          ) : (students as any[]).length === 0 ? (
            <p className="text-muted-foreground">Маълумот мавҷуд нест.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Ному насаб</TableHead>
                  <TableHead>Курс</TableHead>
                  <TableHead>Гурӯҳ</TableHead>
                  <TableHead>Факултет</TableHead>
                  <TableHead>Ҳолат</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(students as any[]).map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono">{s.student_id_number}</TableCell>
                    <TableCell>
                      {s.profile?.first_name} {s.profile?.last_name}
                    </TableCell>
                    <TableCell>{s.course}-курс</TableCell>
                    <TableCell>{s.group?.name ?? "—"}</TableCell>
                    <TableCell>{s.faculty?.name_tg ?? "—"}</TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(s.status)}>{statusLabel(s.status)}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
