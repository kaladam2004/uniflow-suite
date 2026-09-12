import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  UserCheck, Plus, Trash2, Search, Users2,
  Loader2, Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useState } from "react";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/confirmDialog";
import { initials } from "@/lib/utils";

interface GroupRow { id: string; name: string; code: string; course: number }

export default function DeanCuratorsPage() {
  const { roles } = useAuth();
  const qc = useQueryClient();
  const facultyId = roles.find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id;

  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ group_id: "", teacher_user_id: "" });
  const [saving, setSaving] = useState(false);

  const { data: groups = [], isLoading: groupsLoading } = useQuery({
    queryKey: ["dean-curator-groups", facultyId],
    enabled: !!facultyId,
    queryFn: async () => (await supabase.from("groups").select("id, name, code, course").eq("faculty_id", facultyId!).is("deleted_at", null).order("course").order("name")).data as GroupRow[] ?? [],
  });

  const { data: curatorRoles = [], isLoading: curatorsLoading } = useQuery({
    queryKey: ["dean-curator-roles", facultyId],
    enabled: !!facultyId,
    queryFn: async () => (await supabase.from("user_roles").select("id, user_id, group_id, faculty_id").eq("role", "curator").eq("faculty_id", facultyId!).is("revoked_at", null)).data ?? [],
  });

  const curatorUserIds = curatorRoles.map((r) => r.user_id).filter(Boolean);
  const { data: curatorProfiles = [] } = useQuery({
    queryKey: ["dean-curator-profiles", curatorUserIds.join(",")],
    enabled: curatorUserIds.length > 0,
    queryFn: async () => (await supabase.from("profiles").select("user_id, first_name, last_name, email, avatar_url").in("user_id", curatorUserIds)).data ?? [],
  });

  const { data: facultyTeachers = [] } = useQuery({
    queryKey: ["dean-faculty-teachers-for-curator", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data: deps } = await supabase.from("departments").select("id").eq("faculty_id", facultyId!).is("deleted_at", null);
      const depIds = (deps ?? []).map((d) => d.id);
      if (!depIds.length) return [];
      const { data: tp } = await supabase.from("teacher_profiles").select("user_id").in("department_id", depIds).is("deleted_at", null);
      const uids = (tp ?? []).map((t) => t.user_id).filter(Boolean);
      if (!uids.length) return [];
      const { data: profs } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", uids);
      return (profs ?? []).sort((a, b) => (a.last_name ?? "").localeCompare(b.last_name ?? ""));
    },
  });

  const profileMap = new Map(curatorProfiles.map((p) => [p.user_id, p]));
  const curatorMap = new Map(curatorRoles.map((r) => [r.group_id, r]));

  const filteredGroups = groups.filter((g) => g.name.toLowerCase().includes(search.toLowerCase()) || (g.code ?? "").toLowerCase().includes(search.toLowerCase()));
  const isLoading = groupsLoading || curatorsLoading;

  const handleAssign = () => { setForm({ group_id: "", teacher_user_id: "" }); setOpen(true); };

  const saveAssignment = async () => {
    if (!form.group_id || !form.teacher_user_id) { toast.error("Гурӯҳ ва омӯзгорро интихоб кунед"); return; }
    setSaving(true);
    try {
      const existing = curatorMap.get(form.group_id);
      if (existing) {
        await supabase.from("user_roles").update({ revoked_at: new Date().toISOString() }).eq("id", existing.id);
      }
      const { error } = await supabase.from("user_roles").insert([{ user_id: form.teacher_user_id, role: "curator", faculty_id: facultyId, group_id: form.group_id }]);
      if (error) throw error;
      toast.success("Куратор таъин шуд");
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["dean-curator-roles"] });
      qc.invalidateQueries({ queryKey: ["dean-curator-profiles"] });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Хато"); } finally { setSaving(false); }
  };

  const removeCurator = async (roleId: string, groupName: string) => {
    if (!(await confirmDialog(`"${groupName}" гурӯҳидан кураторро хориҷ кардан мехоҳед?`))) return;
    try {
      const { error } = await supabase.from("user_roles").update({ revoked_at: new Date().toISOString() }).eq("id", roleId);
      if (error) throw error;
      toast.success("Куратор хориҷ карда шуд");
      qc.invalidateQueries({ queryKey: ["dean-curator-roles"] });
      qc.invalidateQueries({ queryKey: ["dean-curator-profiles"] });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Хато"); }
  };

  const groupsWithCurator = filteredGroups.filter((g) => curatorMap.has(g.id));
  const groupsWithoutCurator = filteredGroups.filter((g) => !curatorMap.has(g.id));

  return (
    <div className="space-y-5 w-full">

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Кураторони факултет</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Таъини омӯзгорон ба вазифаи куратор барои ҳар гурӯҳ</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative group transition-all duration-300 focus-within:ring-2 focus-within:ring-[hsl(var(--primary)/0.3)] rounded-xl">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 transition-colors group-focus-within:text-[hsl(var(--primary))]" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input type="text" placeholder="Ҷустуҷӯи гурӯҳ..." value={search} onChange={(e) => setSearch(e.target.value)}
              className="h-10 pl-9 pr-3 w-[220px] text-[13px] font-medium rounded-xl outline-none transition-all" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
          </div>
          <Button size="sm" onClick={handleAssign} className="h-10 px-5 gap-2 text-[13px] font-bold rounded-xl shadow-sm hover:shadow-md transition-all duration-300 hover:scale-[1.02] active:scale-[0.98]">
            <Plus className="h-4 w-4" />Куратор таъин кун
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Ҷамъи гурӯҳҳо", value: groups.length, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
          { label: "Бо куратор", value: groupsWithCurator.length, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
          { label: "Бе куратор", value: groups.length - groupsWithCurator.length, color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.1)" },
        ].map((s) => (
          <div key={s.label} className="group relative overflow-hidden flex items-center gap-4 p-5 rounded-2xl transition-all duration-300 hover:shadow-lg hover:-translate-y-1 cursor-default" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="absolute top-0 right-0 w-32 h-32 opacity-[0.03] group-hover:opacity-[0.08] transition-opacity blur-2xl rounded-full translate-x-1/3 -translate-y-1/3" style={{ background: s.color }} />
            <div className="h-12 w-12 flex items-center justify-center rounded-2xl flex-shrink-0 transition-transform group-hover:scale-110 duration-300 shadow-sm" style={{ background: s.bg }}><UserCheck style={{ width: 22, height: 22, color: s.color }} /></div>
            <div className="z-10">
              <p className="text-[24px] font-black tabular-nums tracking-tight leading-none mb-1" style={{ color: "hsl(var(--foreground))" }}>{isLoading ? "—" : s.value}</p>
              <p className="text-[12px] font-medium uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="p-3.5 rounded-2xl flex gap-2.5" style={{ background: "hsl(217 91% 60% / 0.08)", border: "1px solid hsl(217 80% 48% / 0.2)" }}>
        <Info className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: "hsl(217 80% 48%)" }} />
        <p className="text-[11.5px] leading-relaxed" style={{ color: "hsl(217 80% 42%)" }}>
          Куратор ва муаллим — ду нақши алоҳида дар системаанд. Омӯзгор метавонад ҳарду нақшро дошта бошад.
        </p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>
      ) : (
        <div className="space-y-6">
          {groupsWithCurator.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-[11px] font-bold uppercase tracking-widest flex items-center gap-1.5" style={{ color: "hsl(160 68% 30%)" }}>
                <UserCheck className="h-3.5 w-3.5" />Гурӯҳҳои бо куратор ({groupsWithCurator.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {groupsWithCurator.map((g) => {
                  const cr = curatorMap.get(g.id)!;
                  const profile = profileMap.get(cr.user_id);
                  return (
                    <div key={g.id} className="group relative rounded-2xl p-5 transition-all duration-300 hover:shadow-lg hover:-translate-y-1" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <h4 className="text-[15px] font-extrabold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{g.name}</h4>
                          <p className="text-[11px] mt-1 font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>Курси {g.course} <span className="mx-1.5 opacity-40">•</span> <span className="font-mono bg-[hsl(var(--muted))] px-1.5 py-0.5 rounded-md text-[10px]">{g.code}</span></p>
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg shadow-sm" style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>Таъин шуд</span>
                      </div>
                      
                      <div className="h-[1px] w-full mb-4" style={{ background: "linear-gradient(90deg, hsl(var(--border)) 0%, transparent 100%)" }} />

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-10 w-10 rounded-xl shadow-sm border border-[hsl(var(--border)/0.5)]">
                            {profile?.avatar_url && <AvatarImage src={profile.avatar_url} className="object-cover" />}
                            <AvatarFallback className="rounded-xl text-[12px] font-bold" style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>{initials(profile?.last_name ?? null, profile?.first_name ?? null)}</AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="text-[13.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{profile ? `${profile.last_name} ${profile.first_name}` : "—"}</p>
                            <p className="text-[11px] font-medium mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Куратори гурӯҳ</p>
                          </div>
                        </div>
                        <Button variant="ghost" size="icon" onClick={() => removeCurator(cr.id, g.name)} className="h-8 w-8 rounded-lg opacity-0 group-hover:opacity-100 transition-all hover:bg-rose-50 hover:text-rose-600">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {groupsWithoutCurator.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-[11px] font-bold uppercase tracking-widest flex items-center gap-1.5" style={{ color: "hsl(0 72% 44%)" }}>
                <Users2 className="h-3.5 w-3.5" />Гурӯҳҳои бе куратор ({groupsWithoutCurator.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {groupsWithoutCurator.map((g) => (
                  <div key={g.id} className="rounded-2xl p-5 transition-all duration-300 hover:shadow-md hover:border-[hsl(0_72%_44%/0.3)] hover:bg-[hsl(0_78%_52%/0.02)]" style={{ background: "hsl(var(--card))", border: "2px dashed hsl(var(--border))" }}>
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <h4 className="text-[15px] font-extrabold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{g.name}</h4>
                        <p className="text-[11px] mt-1 font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>Курси {g.course} <span className="mx-1.5 opacity-40">•</span> <span className="font-mono bg-[hsl(var(--muted))] px-1.5 py-0.5 rounded-md text-[10px]">{g.code}</span></p>
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg" style={{ background: "hsl(0 78% 52% / 0.08)", color: "hsl(0 72% 44%)" }}>Бе куратор</span>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => { setForm({ group_id: g.id, teacher_user_id: "" }); setOpen(true); }} className="w-full h-10 rounded-xl text-[12.5px] font-bold gap-2 transition-colors hover:bg-[hsl(0_78%_52%/0.05)] hover:text-[hsl(0_72%_44%)] hover:border-[hsl(0_72%_44%/0.3)]">
                      <Plus className="h-4 w-4" />Куратор таъин кун
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {filteredGroups.length === 0 && (
            <div className="py-20 flex flex-col items-center gap-4">
              <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
                <Users2 className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
              </div>
              <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{search ? "Гурӯҳ ёфт нашуд" : "Гурӯҳҳо нестанд"}</p>
            </div>
          )}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(258 83% 58% / 0.12)" }}><UserCheck className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} /></div>
              <DialogTitle className="text-[15px] font-bold">Куратор таъин кун</DialogTitle>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Гурӯҳ <span style={{ color: "hsl(0 84% 50%)" }}>*</span></Label>
              <Select value={form.group_id} onValueChange={(v) => setForm({ ...form, group_id: v })}>
                <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Гурӯҳро интихоб кунед" /></SelectTrigger>
                <SelectContent>{groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name} (курс {g.course}){curatorMap.has(g.id) ? " · дорад" : ""}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Омӯзгор (куратор) <span style={{ color: "hsl(0 84% 50%)" }}>*</span></Label>
              <Select value={form.teacher_user_id} onValueChange={(v) => setForm({ ...form, teacher_user_id: v })}>
                <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Омӯзгорро интихоб кунед" /></SelectTrigger>
                <SelectContent>{facultyTeachers.map((t) => <SelectItem key={t.user_id} value={t.user_id}>{t.last_name} {t.first_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="p-3.5 rounded-2xl flex gap-2.5" style={{ background: "hsl(38 92% 50% / 0.08)", border: "1px solid hsl(38 84% 38% / 0.2)" }}>
              <Info className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: "hsl(38 84% 38%)" }} />
              <p className="text-[11.5px] leading-relaxed" style={{ color: "hsl(38 84% 34%)" }}>Агар гурӯҳ аллакай куратор дошта бошад, куратори қадимӣ бекор карда, нав таъин мешавад.</p>
            </div>
          </div>
          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setOpen(false)} className="rounded-xl text-[13px]">Бекор</Button>
            <Button onClick={saveAssignment} disabled={saving} className="flex-1 rounded-xl text-[13px] gap-1.5">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserCheck className="h-4 w-4" />}Таъин кун
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
