import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartBadge } from "@/components/smart";
import {
  UserCheck, Plus, Trash2, Search, Users2, User,
  Loader2, X, ChevronRight, Info, GraduationCap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useState } from "react";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/confirmDialog";
import { initials } from "@/lib/utils";
import { cn } from "@/lib/utils";

export default function DeanCuratorsPage() {
  const { roles } = useAuth();
  const qc = useQueryClient();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;

  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ group_id: "", teacher_user_id: "" });
  const [saving, setSaving] = useState(false);

  // Load all groups in the faculty
  const { data: groups = [], isLoading: groupsLoading } = useQuery({
    queryKey: ["dean-curator-groups", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data } = await supabase
        .from("groups")
        .select("id, name, code, course")
        .eq("faculty_id", facultyId!)
        .is("deleted_at", null)
        .order("course").order("name");
      return data ?? [];
    },
  });

  // Load current curator assignments (role=curator with group_id set)
  const { data: curatorRoles = [], isLoading: curatorsLoading } = useQuery({
    queryKey: ["dean-curator-roles", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("id, user_id, group_id, faculty_id")
        .eq("role", "curator")
        .eq("faculty_id", facultyId!)
        .is("revoked_at", null);
      return data ?? [];
    },
  });

  // Load profiles of all curators
  const curatorUserIds = (curatorRoles as any[]).map((r) => r.user_id).filter(Boolean);
  const { data: curatorProfiles = [] } = useQuery({
    queryKey: ["dean-curator-profiles", curatorUserIds.join(",")],
    enabled: curatorUserIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("profiles")
        .select("user_id, first_name, last_name, email, avatar_url")
        .in("user_id", curatorUserIds);
      return data ?? [];
    },
  });

  // Load all teachers in the faculty (for assignment dialog)
  const { data: facultyTeachers = [] } = useQuery({
    queryKey: ["dean-faculty-teachers", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      // Get teachers from departments in this faculty
      const { data: deps } = await supabase
        .from("departments").select("id").eq("faculty_id", facultyId!).is("deleted_at", null);
      const depIds = (deps ?? []).map((d: any) => d.id);
      if (!depIds.length) return [];
      const { data: tp } = await supabase
        .from("teacher_profiles").select("user_id")
        .in("department_id", depIds).is("deleted_at", null);
      const uids = (tp ?? []).map((t: any) => t.user_id).filter(Boolean);
      if (!uids.length) return [];
      const { data: profs } = await supabase.from("profiles")
        .select("user_id, first_name, last_name").in("user_id", uids);
      return (profs ?? []).sort((a: any, b: any) => (a.last_name ?? "").localeCompare(b.last_name ?? ""));
    },
  });

  const profileMap = new Map((curatorProfiles as any[]).map((p) => [p.user_id, p]));
  const curatorMap = new Map((curatorRoles as any[]).map((r) => [r.group_id, r]));

  const filteredGroups = (groups as any[]).filter((g) =>
    g.name.toLowerCase().includes(search.toLowerCase()) ||
    (g.code ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const isLoading = groupsLoading || curatorsLoading;

  const handleAssign = () => {
    setForm({ group_id: "", teacher_user_id: "" });
    setOpen(true);
  };

  const saveAssignment = async () => {
    if (!form.group_id || !form.teacher_user_id) {
      toast.error("Гурӯҳ ва омӯзгорро интихоб кунед");
      return;
    }
    setSaving(true);
    try {
      // Remove existing curator for this group first
      const existing = curatorMap.get(form.group_id);
      if (existing) {
        await supabase.from("user_roles")
          .update({ revoked_at: new Date().toISOString() } as any)
          .eq("id", (existing as any).id);
      }
      // Assign new curator
      const { error } = await supabase.from("user_roles").insert([{
        user_id: form.teacher_user_id,
        role: "curator",
        faculty_id: facultyId,
        group_id: form.group_id,
      }] as any);
      if (error) throw error;
      toast.success("Куратор таъин шуд");
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["dean-curator-roles"] });
      qc.invalidateQueries({ queryKey: ["dean-curator-profiles"] });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const removeCurator = async (roleId: string, groupName: string) => {
    if (!(await confirmDialog(`"${groupName}" гурӯҳидан кураторро хариҷ кардан мехоҳед?`))) return;
    try {
      const { error } = await supabase.from("user_roles")
        .update({ revoked_at: new Date().toISOString() } as any)
        .eq("id", roleId);
      if (error) throw error;
      toast.success("Куратор хариҷ карда шуд");
      qc.invalidateQueries({ queryKey: ["dean-curator-roles"] });
      qc.invalidateQueries({ queryKey: ["dean-curator-profiles"] });
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const groupsWithCurator = filteredGroups.filter((g) => curatorMap.has(g.id));
  const groupsWithoutCurator = filteredGroups.filter((g) => !curatorMap.has(g.id));

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">

        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <UserCheck className="h-3 w-3 mr-1" />
              Таъини куратор
            </div>
            <h1 className="premium-h1">Кураторони факултет</h1>
            <p className="premium-subtitle">
              Таъини омӯзгорон ба вазифаи куратор барои ҳар гурӯҳ. Омӯзгор метавонад ҳам куратор, ҳам дарс диҳад.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Ҷустуҷӯи гурӯҳ..."
                className="h-10 pl-10 w-[220px] bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="h-6 w-px bg-slate-200" />
            <Button onClick={handleAssign} className="h-10 px-6 rounded-xl premium-shadow gap-2 font-bold text-xs">
              <Plus className="h-4 w-4" />
              Куратор таъин кун
            </Button>
          </div>
        </div>

        {/* ── Stats ──────────────────────────────────────────── */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {[
            { label: "Ҷамъи гурӯҳҳо", value: (groups as any[]).length, color: "blue" },
            { label: "Бо куратор", value: groupsWithCurator.length, color: "green" },
            { label: "Бе куратор", value: (groups as any[]).length - groupsWithCurator.length, color: "rose" },
          ].map((s) => (
            <div key={s.label} className="premium-card p-5">
              <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{s.label}</p>
              <p className={cn("text-3xl font-black mt-1",
                s.color === "blue" ? "text-blue-600" : s.color === "green" ? "text-emerald-600" : "text-rose-600"
              )}>
                {isLoading ? "—" : s.value}
              </p>
            </div>
          ))}
        </div>

        {/* ── Info Note ──────────────────────────────────────── */}
        <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100 flex gap-3">
          <Info className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
          <p className="text-[11px] text-blue-700 leading-relaxed font-medium">
            Куратор ва муаллим — ду нақши алоҳида дар системаанд. Омӯзгор метавонад ҳарду нақшро дошта бошад. Аз менюи болоии системаи худ интихоб мекунад, ки дар кадом намо кор кунад.
          </p>
        </div>

        {/* ── Groups with curators ───────────────────────────── */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
          </div>
        ) : (
          <div className="space-y-8">
            {/* Groups WITH curator */}
            {groupsWithCurator.length > 0 && (
              <div className="space-y-4">
                <h3 className="font-black text-sm uppercase tracking-widest text-emerald-700 flex items-center gap-2 px-2">
                  <UserCheck className="h-4 w-4" />
                  Гурӯҳҳои бо куратор ({groupsWithCurator.length})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {groupsWithCurator.map((g: any) => {
                    const cr = curatorMap.get(g.id) as any;
                    const profile = profileMap.get(cr?.user_id) as any;
                    return (
                      <div key={g.id} className="premium-card p-5 group hover:border-emerald-200 transition-all">
                        <div className="flex items-start justify-between mb-4">
                          <div>
                            <h4 className="font-black text-sm text-slate-800">{g.name}</h4>
                            <p className="text-[10px] text-muted-foreground">Курс {g.course} · {g.code}</p>
                          </div>
                          <SmartBadge variant="success" className="text-[9px]">Куратор таъин</SmartBadge>
                        </div>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <Avatar className="h-9 w-9 rounded-xl">
                              {profile?.avatar_url && <img src={profile.avatar_url} className="object-cover" />}
                              <AvatarFallback className="bg-emerald-50 text-emerald-600 text-xs font-black">
                                {initials(profile?.last_name, profile?.first_name)}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="font-bold text-sm text-slate-800">
                                {profile ? `${profile.last_name} ${profile.first_name}` : "—"}
                              </p>
                              <p className="text-[10px] text-muted-foreground">Куратор</p>
                            </div>
                          </div>
                          <Button
                            variant="ghost" size="sm"
                            onClick={() => removeCurator(cr.id, g.name)}
                            className="h-8 w-8 p-0 rounded-lg hover:bg-rose-50 hover:text-rose-600 opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Groups WITHOUT curator */}
            {groupsWithoutCurator.length > 0 && (
              <div className="space-y-4">
                <h3 className="font-black text-sm uppercase tracking-widest text-rose-600 flex items-center gap-2 px-2">
                  <Users2 className="h-4 w-4" />
                  Гурӯҳҳои бе куратор ({groupsWithoutCurator.length})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {groupsWithoutCurator.map((g: any) => (
                    <div key={g.id} className="premium-card p-5 border-dashed hover:border-primary/30 transition-all group">
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <h4 className="font-black text-sm text-slate-800">{g.name}</h4>
                          <p className="text-[10px] text-muted-foreground">Курс {g.course} · {g.code}</p>
                        </div>
                        <SmartBadge variant="rose" className="text-[9px]">Бе куратор</SmartBadge>
                      </div>
                      <Button
                        variant="outline" size="sm"
                        onClick={() => { setForm({ group_id: g.id, teacher_user_id: "" }); setOpen(true); }}
                        className="w-full h-9 rounded-xl border-dashed text-xs font-bold gap-2 hover:bg-primary hover:text-white hover:border-primary transition-all"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Куратор таъин кун
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {filteredGroups.length === 0 && (
              <div className="premium-card py-20 text-center">
                <Users2 className="h-12 w-12 text-slate-200 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground italic">
                  {search ? "Гурӯҳ ёфт нашуд" : "Гурӯҳҳо нестанд"}
                </p>
              </div>
            )}
          </div>
        )}

      </div>

      {/* ── Assign Dialog ──────────────────────────────────── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md premium-glass border-white/40 overflow-hidden p-0">
          <div className="p-6 bg-primary/5 border-b border-primary/10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-black tracking-tight">Куратор таъин кун</DialogTitle>
                <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mt-0.5">Таъини гурӯҳ</p>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setOpen(false)} className="rounded-full h-8 w-8">
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="p-8 space-y-5">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Гурӯҳ *</Label>
              <Select value={form.group_id} onValueChange={(v) => setForm({ ...form, group_id: v })}>
                <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200">
                  <SelectValue placeholder="Гурӯҳро интихоб кунед" />
                </SelectTrigger>
                <SelectContent>
                  {(groups as any[]).map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.name} (курс {g.course})
                      {curatorMap.has(g.id) ? " · Куратор дорад" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Омӯзгор (куратор) *</Label>
              <Select value={form.teacher_user_id} onValueChange={(v) => setForm({ ...form, teacher_user_id: v })}>
                <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200">
                  <SelectValue placeholder="Омӯзгорро интихоб кунед" />
                </SelectTrigger>
                <SelectContent>
                  {(facultyTeachers as any[]).map((t) => (
                    <SelectItem key={t.user_id} value={t.user_id}>
                      {t.last_name} {t.first_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="p-4 bg-amber-50/50 rounded-2xl border border-amber-100 flex gap-3">
              <Info className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
              <p className="text-[10px] text-amber-700 leading-relaxed font-medium">
                Агар гурӯҳ аллакай куратор дошта бошад, куратори қадимӣ бекор карда, нав таъин мешавад.
              </p>
            </div>
          </div>

          <DialogFooter className="p-6 bg-slate-50/50 border-t border-slate-100 flex items-center gap-3 sm:justify-end">
            <Button variant="outline" onClick={() => setOpen(false)} className="h-11 px-6 rounded-xl font-black text-xs">
              Бекор
            </Button>
            <Button onClick={saveAssignment} disabled={saving} className="h-11 px-8 rounded-xl premium-shadow font-black text-xs gap-2">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserCheck className="h-4 w-4" />}
              Таъин кун
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
