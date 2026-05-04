import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { Input } from "@/components/ui/input";
import { Building2, GraduationCap, Users, Search } from "lucide-react";

interface FacultyRow {
  id: string;
  name: string;
  code: string | null;
  dean: string | null;
  departments: number;
  groups: number;
  students: number;
}

export default function RectorFacultiesPage() {
  const [search, setSearch] = useState("");

  const { data: faculties = [], isLoading: loadingFaculties } = useQuery({
    queryKey: ["rector-faculties-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("faculties")
        .select("id, name_tg, code, dean_user_id")
        .is("deleted_at", null)
        .order("name_tg");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const { data: deans = [] } = useQuery({
    queryKey: ["rector-faculty-deans"],
    enabled: faculties.length > 0,
    queryFn: async () => {
      const ids = faculties.map((f: any) => f.dean_user_id).filter(Boolean);
      if (!ids.length) return [];
      const { data, error } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name")
        .in("user_id", ids);
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const { data: allDepts = [] } = useQuery({
    queryKey: ["rector-faculties-depts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("departments").select("faculty_id").is("deleted_at", null);
      if (error) throw error;
      return (data ?? []) as { faculty_id: string }[];
    },
  });

  const { data: allGroups = [] } = useQuery({
    queryKey: ["rector-faculties-groups"],
    queryFn: async () => {
      const { data, error } = await supabase.from("groups").select("faculty_id").is("deleted_at", null);
      if (error) throw error;
      return (data ?? []) as { faculty_id: string }[];
    },
  });

  const { data: allStudents = [] } = useQuery({
    queryKey: ["rector-faculties-students"],
    queryFn: async () => {
      const { data, error } = await supabase.from("students").select("faculty_id").is("deleted_at", null);
      if (error) throw error;
      return (data ?? []) as { faculty_id: string }[];
    },
  });

  const rows: FacultyRow[] = useMemo(() => {
    return faculties.map((f: any) => {
      const dean = deans.find((d: any) => d.user_id === f.dean_user_id);
      return {
        id: f.id,
        name: f.name_tg ?? "—",
        code: f.code ?? null,
        dean: dean ? `${dean.first_name ?? ""} ${dean.last_name ?? ""}`.trim() || null : null,
        departments: allDepts.filter((d) => d.faculty_id === f.id).length,
        groups:      allGroups.filter((g) => g.faculty_id === f.id).length,
        students:    allStudents.filter((s) => s.faculty_id === f.id).length,
      };
    });
  }, [faculties, deans, allDepts, allGroups, allStudents]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.code ?? "").toLowerCase().includes(q) ||
        (r.dean ?? "").toLowerCase().includes(q)
    );
  }, [rows, search]);

  const totalStudents    = rows.reduce((a, r) => a + r.students, 0);
  const totalDepartments = rows.reduce((a, r) => a + r.departments, 0);
  const totalGroups      = rows.reduce((a, r) => a + r.groups, 0);

  const loading = loadingFaculties;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Building2 className="h-6 w-6 text-primary" />
        <div>
          <h2 className="text-xl font-bold">Факултетҳо</h2>
          <p className="text-sm text-muted-foreground">Назари умумӣ ба тамоми факултетҳои донишгоҳ</p>
        </div>
      </div>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SmartStatCard label="Факултетҳо" value={rows.length}      icon={Building2}     tone="rose"   />
        <SmartStatCard label="Кафедраҳо"  value={totalDepartments} icon={GraduationCap} tone="amber"  />
        <SmartStatCard label="Гурӯҳҳо"   value={totalGroups}      icon={Users}         tone="violet" />
        <SmartStatCard label="Донишҷӯён"  value={totalStudents}    icon={Users}         tone="blue"   />
      </section>

      <SmartCard number={1} title="Рӯйхати факултетҳо" flush>
        <div className="mb-3 px-1">
          <div className="relative max-w-sm">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="h-9 pl-9"
              placeholder="Ҷустуҷӯ бо ном, код, декан..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <SmartTable
          columns={[
            { key: "n",    header: "№",       width: "40px",  render: (_: any, i: number) => <span className="text-[hsl(var(--sm-text-muted))]">{i + 1}</span> },
            { key: "name", header: "Факултет",                render: (r: FacultyRow) => <span className="font-medium">{r.name}</span> },
            { key: "code", header: "Код",                    render: (r: FacultyRow) => <span className="font-mono text-[11px]">{r.code ?? "—"}</span> },
            {
              key: "dean", header: "Декан",
              render: (r: FacultyRow) =>
                r.dean ? r.dean : <span className="text-[hsl(var(--sm-text-muted))] text-xs italic">Таъин нашудааст</span>,
            },
            { key: "d", header: "Кафедра", numeric: true, render: (r: FacultyRow) => r.departments },
            { key: "g", header: "Гурӯҳ",   numeric: true, render: (r: FacultyRow) => r.groups },
            { key: "s", header: "Донишҷӯ", numeric: true, render: (r: FacultyRow) => <SmartBadge variant="info">{r.students}</SmartBadge> },
          ]}
          rows={filtered}
          rowKey={(r: FacultyRow) => r.id}
          emptyMessage={loading ? "Бор шуда истодааст..." : "Факултет нест"}
        />
      </SmartCard>
    </div>
  );
}
