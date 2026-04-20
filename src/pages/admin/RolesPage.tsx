import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Shield, Trash2, Search, UserPlus } from "lucide-react";
import { useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";

const ALL_ROLES = [
  "super_admin", "rector", "academic_council", "dean", "vice_dean",
  "head_of_department", "teacher", "curator", "student", "parent",
  "registrar", "librarian", "dormitory_manager", "exam_manager", "test_center_admin",
] as const;

const ROLE_COLORS: Record<string, string> = {
  super_admin: "bg-red-100 text-red-800", rector: "bg-purple-100 text-purple-800",
  academic_council: "bg-indigo-100 text-indigo-800", dean: "bg-blue-100 text-blue-800",
  vice_dean: "bg-sky-100 text-sky-800", head_of_department: "bg-cyan-100 text-cyan-800",
  teacher: "bg-green-100 text-green-800", curator: "bg-teal-100 text-teal-800",
  student: "bg-yellow-100 text-yellow-800", parent: "bg-orange-100 text-orange-800",
  registrar: "bg-amber-100 text-amber-800", librarian: "bg-lime-100 text-lime-800",
  dormitory_manager: "bg-emerald-100 text-emerald-800", exam_manager: "bg-violet-100 text-violet-800",
  test_center_admin: "bg-pink-100 text-pink-800",
};

export default function RolesPage() {
  const { user: currentUser } = useAuth();
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [filterRole, setFilterRole] = useState("all");
  const [assignDialog, setAssignDialog] = useState(false);
  const [form, setForm] = useState({ user_id: "", role: "student", faculty_id: "", department_id: "", group_id: "" });

  const { data: roleRows = [], isLoading } = useQuery({
    queryKey: ["all-roles"],
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("*, profile:profiles!user_roles_user_id_fkey(first_name, last_name, email)")
        .is("revoked_at", null)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const { data: profiles = [] } = useQuery({
    queryKey: ["profiles-for-roles"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, first_name, last_name, email").is("deleted_at", null).order("last_name");
      return data ?? [];
    },
  });

  const { data: faculties = [] } = useQuery({
    queryKey: ["faculties-list"],
    queryFn: async () => {
      const { data } = await supabase.from("faculties").select("id, name_tg").is("deleted_at", null);
      return data ?? [];
    },
  });

  const assignRole = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("user_roles").insert({
        user_id: form.user_id,
        role: form.role as any,
        faculty_id: form.faculty_id || null,
        department_id: form.department_id || null,
        group_id: form.group_id || null,
        granted_by: currentUser!.id,
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["all-roles"] });
      setAssignDialog(false);
      setForm({ user_id: "", role: "student", faculty_id: "", department_id: "", group_id: "" });
      toast.success("Нақш таъин шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const revokeRole = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("user_roles").update({ revoked_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["all-roles"] }); toast.success("Нақш гирифта шуд"); },
    onError: () => toast.error("Хато"),
  });

  const roleCounts = ALL_ROLES.reduce((acc, r) => {
    acc[r] = (roleRows as any[]).filter(row => row.role === r).length;
    return acc;
  }, {} as Record<string, number>);

  const filtered = (roleRows as any[]).filter(row => {
    const name = `${row.profile?.last_name ?? ""} ${row.profile?.first_name ?? ""} ${row.profile?.email ?? ""}`.toLowerCase();
    const matchSearch = !search || name.includes(search.toLowerCase());
    const matchRole = filterRole === "all" || row.role === filterRole;
    return matchSearch && matchRole;
  });

  return (
    <div className="p-6 space-y-6 max-w-6xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Shield className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">Нақшҳо ва ҳуқуқҳо</h1>
          <Badge variant="secondary">{roleRows.length} нақш</Badge>
        </div>
        <Button onClick={() => setAssignDialog(true)}><UserPlus className="h-4 w-4 mr-1" />Нақш таъин кардан</Button>
      </div>

      {/* Role summary */}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
        {ALL_ROLES.map(r => (
          <button
            key={r}
            onClick={() => setFilterRole(filterRole === r ? "all" : r)}
            className={`p-2 rounded-lg border text-left transition-colors ${filterRole === r ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}
          >
            <p className="text-xs text-muted-foreground truncate">{t(`roles.${r}`)}</p>
            <p className="font-bold text-lg">{roleCounts[r] || 0}</p>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Ҷустуҷӯи корбар…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={filterRole} onValueChange={setFilterRole}>
          <SelectTrigger className="w-48"><SelectValue placeholder="Ҳамаи нақшҳо" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Ҳамаи нақшҳо</SelectItem>
            {ALL_ROLES.map(r => <SelectItem key={r} value={r}>{t(`roles.${r}`)}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Корбар</TableHead>
              <TableHead>Нақш</TableHead>
              <TableHead>Scope</TableHead>
              <TableHead>Таъинкунанда</TableHead>
              <TableHead>Сана</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={6} className="text-center py-6 text-muted-foreground">Боркунӣ…</TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center py-6 text-muted-foreground">Натиҷа нест</TableCell></TableRow>
            ) : filtered.map((row: any) => (
              <TableRow key={row.id}>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Avatar className="h-7 w-7">
                      <AvatarFallback className="text-xs bg-primary/10">
                        {(row.profile?.first_name?.[0] ?? "") + (row.profile?.last_name?.[0] ?? "")}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium text-sm">{row.profile?.last_name} {row.profile?.first_name}</p>
                      <p className="text-xs text-muted-foreground">{row.profile?.email}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ROLE_COLORS[row.role] ?? "bg-gray-100 text-gray-800"}`}>
                    {t(`roles.${row.role}`)}
                  </span>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {row.faculty_id ? "faculty" : row.department_id ? "dept" : row.group_id ? "group" : "global"}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">{row.assigned_by ? "admin" : "—"}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{new Date(row.created_at).toLocaleDateString("tg-TJ")}</TableCell>
                <TableCell>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-red-500 hover:text-red-700 hover:bg-red-50"
                    onClick={() => revokeRole.mutate(row.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      {/* Assign dialog */}
      <Dialog open={assignDialog} onOpenChange={setAssignDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Нақш таъин кардан</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Корбар *</Label>
              <Select value={form.user_id} onValueChange={v => setForm(p => ({ ...p, user_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Корбарро интихоб кунед…" /></SelectTrigger>
                <SelectContent className="max-h-60">
                  {(profiles as any[]).map(p => (
                    <SelectItem key={p.user_id} value={p.user_id}>
                      {p.last_name} {p.first_name} <span className="text-muted-foreground text-xs">({p.email})</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Нақш *</Label>
              <Select value={form.role} onValueChange={v => setForm(p => ({ ...p, role: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ALL_ROLES.map(r => <SelectItem key={r} value={r}>{t(`roles.${r}`)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {["dean", "vice_dean", "head_of_department", "curator", "teacher", "registrar"].includes(form.role) && (
              <div>
                <Label>Факулта (ихтиёрӣ)</Label>
                <Select value={form.faculty_id} onValueChange={v => setForm(p => ({ ...p, faculty_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Глобалӣ" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Глобалӣ (ҳама факулта)</SelectItem>
                    {(faculties as any[]).map(f => <SelectItem key={f.id} value={f.id}>{f.name_tg}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignDialog(false)}>Бекор</Button>
            <Button onClick={() => { if (!form.user_id) return; assignRole.mutate(); }} disabled={assignRole.isPending || !form.user_id}>
              Таъин кардан
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
