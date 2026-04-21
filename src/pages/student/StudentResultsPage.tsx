import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FileSpreadsheet, TrendingUp, Award, BookOpen } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const GRADE_COLORS: Record<string, string> = {
  A: "bg-emerald-100 text-emerald-800 border-emerald-200",
  B: "bg-blue-100 text-blue-800 border-blue-200",
  C: "bg-amber-100 text-amber-800 border-amber-200",
  D: "bg-orange-100 text-orange-800 border-orange-200",
  F: "bg-rose-100 text-rose-800 border-rose-200",
};

export default function StudentResultsPage() {
  const { user } = useAuth();

  const { data: student } = useQuery({
    queryKey: ["student-self-mini2", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("students").select("id").eq("user_id", user!.id).maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  const { data: results = [], isLoading } = useQuery({
    queryKey: ["student-results-page", student?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("final_results")
        .select(`*, subject:subjects(name_tg, code, credits), semester:semesters(type, academic_year:academic_years(name))`)
        .eq("student_id", student!.id)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
    enabled: !!student?.id,
  });

  const passed = results.filter((r: any) => r.is_passed).length;
  const failed = results.filter((r: any) => r.is_passed === false).length;
  const totalCredits = results.filter((r: any) => r.is_passed).reduce((s: number, r: any) => s + (r.subject?.credits ?? 0), 0);
  const validGrades = results.filter((r: any) => r.numeric_grade != null);
  const gpa = validGrades.length > 0
    ? (validGrades.reduce((s: number, r: any) => s + r.numeric_grade, 0) / validGrades.length).toFixed(2)
    : "0.00";

  // Group by semester
  const bySemester: Record<string, any[]> = {};
  results.forEach((r: any) => {
    const key = `${r.semester?.academic_year?.name ?? "—"} • ${r.semester?.type === "fall" ? "Тирамоҳ" : "Баҳор"}`;
    if (!bySemester[key]) bySemester[key] = [];
    bySemester[key].push(r);
  });

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-center gap-3">
        <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
          <FileSpreadsheet className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Натиҷаҳои ман</h1>
          <p className="text-sm text-muted-foreground">Баҳои нихоии ҳамаи фанҳо</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="border-none shadow-premium">
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center"><TrendingUp className="h-5 w-5" /></div>
              <div>
                <p className="text-xs uppercase font-bold text-muted-foreground">GPA</p>
                <p className="text-2xl font-black">{gpa}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-none shadow-premium">
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center"><Award className="h-5 w-5" /></div>
              <div>
                <p className="text-xs uppercase font-bold text-muted-foreground">Кредитҳо</p>
                <p className="text-2xl font-black">{totalCredits}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-none shadow-premium">
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center"><BookOpen className="h-5 w-5" /></div>
              <div>
                <p className="text-xs uppercase font-bold text-muted-foreground">Гузашт</p>
                <p className="text-2xl font-black text-emerald-600">{passed}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-none shadow-premium">
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center"><BookOpen className="h-5 w-5" /></div>
              <div>
                <p className="text-xs uppercase font-bold text-muted-foreground">Афтид</p>
                <p className="text-2xl font-black text-rose-600">{failed}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : results.length === 0 ? (
        <Card className="p-12 text-center">
          <FileSpreadsheet className="h-12 w-12 mx-auto text-muted-foreground mb-4 opacity-30" />
          <h3 className="font-semibold">Натиҷа нест</h3>
          <p className="text-sm text-muted-foreground">Натиҷаҳои нихоии шумо пас аз сессия дар ин ҷо нишон дода мешаванд.</p>
        </Card>
      ) : (
        Object.entries(bySemester).map(([sem, items]) => (
          <Card key={sem} className="border-none shadow-premium bg-white overflow-hidden">
            <CardHeader className="bg-muted/30 border-b">
              <CardTitle className="text-base">{sem}</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Фан</TableHead>
                    <TableHead className="text-center">Кредит</TableHead>
                    <TableHead className="text-center">R1</TableHead>
                    <TableHead className="text-center">R2</TableHead>
                    <TableHead className="text-center">Имтиҳон</TableHead>
                    <TableHead className="text-center">Итоғӣ</TableHead>
                    <TableHead className="text-center">Баҳо</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((r: any) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium text-sm">
                        {r.subject?.name_tg}
                        <div className="text-[10px] text-muted-foreground font-mono">{r.subject?.code}</div>
                      </TableCell>
                      <TableCell className="text-center text-sm">{r.subject?.credits ?? "—"}</TableCell>
                      <TableCell className="text-center text-sm">{r.r1_score ?? "—"}</TableCell>
                      <TableCell className="text-center text-sm">{r.r2_score ?? "—"}</TableCell>
                      <TableCell className="text-center text-sm">{r.exam_score ?? "—"}</TableCell>
                      <TableCell className="text-center font-bold">{r.final_score?.toFixed(1) ?? "—"}</TableCell>
                      <TableCell className="text-center">
                        {r.letter_grade ? (
                          <Badge variant="outline" className={`${GRADE_COLORS[r.letter_grade] ?? ""} font-bold`}>
                            {r.letter_grade} ({r.numeric_grade})
                          </Badge>
                        ) : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
