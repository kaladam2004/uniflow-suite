import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Trash2, ShieldPlus, Search, Users, Loader2 } from "lucide-react";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Skeleton } from "@/components/ui/skeleton";
import { TableResponsive, TableCard, TableRowCard, TableCellCard } from "@/components/ui/TableResponsive";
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
  const [search, setSearch] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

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
    setIsSubmitting(true);
    try {
      const { data, error } = await supabase.from("user_roles").insert({
        user_id: target.user_id,
        role: newRole,
      }).select("id").single();
      if (error) throw error;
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
    } catch (e: any) {
      toast.error(e.message || "Хатогӣ ҳангоми таъини нақш");
    } finally {
      setIsSubmitting(false);
    }
  };

  const revokeRole = async (id: string, role: AppRole) => {
    if (!(await confirm({
      title: "Нақшро бекор кардан?",
      description: `Нақши "${t(`roles.${role}`)}" аз ин корбар хориҷ мешавад.`,
      destructive: true,
    }))) return;
    try {
      const { error } = await supabase.from("user_roles").delete().eq("id", id);
      if (error) throw error;
      await logAudit({
        action: "role.revoked",
        resource_type: "user_roles",
        resource_id: id,
        details: { role },
        user_id: user?.id,
      });
      toast.success("Нақш бекор шуд");
      void load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const openManage = (u: UserRow) => {
    setTarget(u);
    setNewRole("student");
    setOpen(true);
  };

  const filtered = users.filter((u) => {
    const term = search.toLowerCase();
    const name = `${u.first_name || ""} ${u.last_name || ""}`.toLowerCase();
    return name.includes(term) || (u.email || "").toLowerCase().includes(term);
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {dialog}
      
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="smart-page-h1 flex items-center gap-2">
            <Users className="h-6 w-6 text-primary" />
            {t("nav.users")}
          </h1>
          <p className="smart-page-subtitle">
            Идоракунии корбарон ва нақшҳои система
          </p>
        </div>
      </div>

      <PremiumCard className="p-0">
        <div className="p-4 sm:p-6 border-b border-border/50 bg-muted/20">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t("common.search") || "Ҷустуҷӯи корбар (Ном ё Email)..."}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-10 bg-background"
            />
          </div>
        </div>

        <TableResponsive>
          <table className="smart-table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Ном ва Насаб</th>
                <th>{t("common.status") || "Ҳолат"}</th>
                <th>{t("nav.roles") || "Нақшҳо"}</th>
                <th className="text-right">{t("common.actions") || "Амалҳо"}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td><Skeleton className="h-5 w-48" /></td>
                    <td><Skeleton className="h-5 w-32" /></td>
                    <td><Skeleton className="h-5 w-16" /></td>
                    <td><Skeleton className="h-5 w-24" /></td>
                    <td className="text-right"><Skeleton className="h-8 w-24 ml-auto" /></td>
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-muted-foreground">
                    <div className="flex flex-col items-center gap-2">
                      <Users className="h-8 w-8 opacity-20" />
                      <p>Корбар ёфт нашуд</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((u) => (
                  <tr key={u.user_id} className="group">
                    <td className="text-sm font-medium text-foreground">{u.email}</td>
                    <td className="text-sm">
                      {[u.last_name, u.first_name].filter(Boolean).join(" ") || "—"}
                    </td>
                    <td>
                      <Badge className={`smart-badge ${u.status === "active" ? "smart-badge--success" : "smart-badge--neutral"}`}>
                        {t(`status.${u.status}`)}
                      </Badge>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        {u.role_ids.length === 0 ? (
                          <span className="text-xs text-muted-foreground">—</span>
                        ) : u.role_ids.map((r) => (
                          <Badge key={r.id} variant="outline" className="text-[11px] font-normal gap-1 pl-2 pr-1 py-0.5 bg-background">
                            {t(`roles.${r.role}`)}
                            <button 
                              onClick={() => revokeRole(r.id, r.role)} 
                              className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-full p-0.5 transition-colors"
                              title="Бекор кардан"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="text-right">
                      <Button size="sm" variant="outline" onClick={() => openManage(u)} className="h-8 text-[12px]">
                        <ShieldPlus className="h-3.5 w-3.5 mr-1.5 text-primary" />
                        Таъини нақш
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </TableResponsive>

        {/* Mobile Card View */}
        <TableCard>
          {loading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <TableRowCard key={i}>
                <Skeleton className="h-5 w-48 mb-2" />
                <div className="space-y-1">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-16" />
                </div>
              </TableRowCard>
            ))
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <div className="flex flex-col items-center gap-2">
                <Users className="h-8 w-8 opacity-20" />
                <p>Корбар ёфт нашуд</p>
              </div>
            </div>
          ) : (
            filtered.map((u) => (
              <TableRowCard key={u.user_id}>
                <div className="font-medium text-sm text-foreground mb-2">{u.email}</div>
                <TableCellCard label="Ном ва Насаб" value={[u.last_name, u.first_name].filter(Boolean).join(" ") || "—"} />
                <TableCellCard label="Ҳолат" value={
                  <Badge className={`smart-badge ${u.status === "active" ? "smart-badge--success" : "smart-badge--neutral"} text-xs`}>
                    {t(`status.${u.status}`)}
                  </Badge>
                } />
                <TableCellCard label="Нақшҳо" value={
                  <div className="flex flex-wrap gap-1">
                    {u.role_ids.length === 0 ? (
                      <span className="text-xs text-muted-foreground">—</span>
                    ) : u.role_ids.map((r) => (
                      <Badge key={r.id} variant="outline" className="text-[10px] font-normal gap-1 pl-1.5 pr-1 py-0.5 bg-background">
                        {t(`roles.${r.role}`)}
                        <button 
                          onClick={() => revokeRole(r.id, r.role)} 
                          className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-full p-0.5 transition-colors"
                          title="Бекор кардан"
                        >
                          <Trash2 className="h-2.5 w-2.5" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                } />
                <div className="flex justify-end pt-2">
                  <Button size="sm" variant="outline" onClick={() => openManage(u)} className="h-8 text-[12px]">
                    <ShieldPlus className="h-3.5 w-3.5 mr-1.5 text-primary" />
                    Таъини нақш
                  </Button>
                </div>
              </TableRowCard>
            ))
          )}
        </TableCard>
      </PremiumCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Таъини нақши нав</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div className="p-3 bg-muted/30 rounded-lg text-sm border">
              <span className="text-muted-foreground">Корбар:</span> <span className="font-medium">{target?.email}</span>
            </div>
            <div className="space-y-1.5">
              <Label>Нақшро интихоб кунед <span className="text-destructive">*</span></Label>
              <Select value={newRole} onValueChange={(v) => setNewRole(v as AppRole)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ALL_ROLES.map((r) => (
                    <SelectItem key={r} value={r}>{t(`roles.${r}`)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="pt-4">
            <Button variant="outline" onClick={() => setOpen(false)} disabled={isSubmitting}>
              {t("common.cancel")}
            </Button>
            <Button onClick={grantRole} className="premium-btn-primary" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Таъин кардан
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
