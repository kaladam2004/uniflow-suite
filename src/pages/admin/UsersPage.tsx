import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Trash2, ShieldPlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useConfirm } from "@/components/smart";
import { logAudit } from "@/lib/auditLog";
import { useAuth } from "@/contexts/AuthContext";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

const ALL_ROLES: AppRole[] = [
  "super_admin", "rector", "academic_council", "dean", "vice_dean",
  "head_of_department", "teacher", "curator", "student", "parent",
  "registrar", "librarian", "dormitory_manager", "exam_manager", "test_center_admin",
];

interface UserRow {
  user_id: string;
  email: string | null;
  first_name: string | null;
  last_name: string | null;
  status: string;
  roles: AppRole[];
  role_ids: { id: string; role: AppRole }[];
}

export default function UsersPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { confirm, dialog } = useConfirm();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<UserRow | null>(null);
  const [newRole, setNewRole] = useState<AppRole>("student");

  const load = async () => {
    setLoading(true);
    const [{ data: profiles }, { data: roles }] = await Promise.all([
      supabase.from("profiles").select("user_id, email, first_name, last_name, status").is("deleted_at", null),
      supabase.from("user_roles").select("id, user_id, role").is("revoked_at", null),
    ]);
    const rows: UserRow[] = (profiles ?? []).map((p) => {
      const userRoles = (roles ?? []).filter((r) => r.user_id === p.user_id);
      return {
        user_id: p.user_id,
        email: p.email,
        first_name: p.first_name,
        last_name: p.last_name,
        status: p.status,
        roles: userRoles.map((r) => r.role as AppRole),
        role_ids: userRoles.map((r) => ({ id: r.id, role: r.role as AppRole })),
      };
    });
    setUsers(rows);
    setLoading(false);
  };

  useEffect(() => { void load(); }, []);

  const grantRole = async () => {
    if (!target) return;
    const { data, error } = await supabase.from("user_roles").insert({
      user_id: target.user_id,
      role: newRole,
    }).select("id").single();
    if (error) return toast.error(error.message);
    await logAudit({
      action: "role.granted",
      resource_type: "user_roles",
      resource_id: data?.id,
      details: { target_user: target.user_id, role: newRole },
      user_id: user?.id,
    });
    toast.success("Нақш таъин шуд");
    setOpen(false);
    void load();
  };

  const revokeRole = async (id: string, role: AppRole) => {
    if (!(await confirm({
      title: "Нақшро бекор кардан?",
      description: `Нақши "${role}" аз ин корбар хориҷ мешавад.`,
      destructive: true,
    }))) return;
    const { error } = await supabase.from("user_roles").delete().eq("id", id);
    if (error) return toast.error(error.message);
    await logAudit({
      action: "role.revoked",
      resource_type: "user_roles",
      resource_id: id,
      details: { role },
      user_id: user?.id,
    });
    toast.success("Нақш бекор шуд");
    void load();
  };

  const openManage = (u: UserRow) => {
    setTarget(u);
    setNewRole("student");
    setOpen(true);
  };

  return (
    <div className="space-y-4 max-w-7xl">
      {dialog}
      <Card>
        <CardHeader>
          <CardTitle>{t("nav.users")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Ном</TableHead>
                  <TableHead>{t("common.status")}</TableHead>
                  <TableHead>{t("nav.roles")}</TableHead>
                  <TableHead className="text-right">{t("common.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={5} className="text-center text-sm py-8 text-muted-foreground">{t("common.loading")}</TableCell></TableRow>
                ) : users.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center text-sm py-8 text-muted-foreground">—</TableCell></TableRow>
                ) : users.map((u) => (
                  <TableRow key={u.user_id}>
                    <TableCell className="text-sm">{u.email}</TableCell>
                    <TableCell className="text-sm">
                      {[u.last_name, u.first_name].filter(Boolean).join(" ") || "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={u.status === "active" ? "secondary" : "outline"}>
                        {t(`status.${u.status}`)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {u.role_ids.length === 0 ? (
                          <span className="text-xs text-muted-foreground">—</span>
                        ) : u.role_ids.map((r) => (
                          <Badge key={r.id} variant="outline" className="text-[10px] gap-1">
                            {t(`roles.${r.role}`)}
                            <button onClick={() => revokeRole(r.id, r.role)} className="hover:text-destructive">
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => openManage(u)}>
                        <ShieldPlus className="h-3.5 w-3.5 mr-1.5" />
                        Нақш
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Таъини нақш — {target?.email}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Label>Нақш</Label>
            <Select value={newRole} onValueChange={(v) => setNewRole(v as AppRole)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {ALL_ROLES.map((r) => (
                  <SelectItem key={r} value={r}>{t(`roles.${r}`)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
            <Button onClick={grantRole} className="bg-gradient-primary">{t("common.save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
