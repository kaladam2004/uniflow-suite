import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Card, CardContent, CardHeader, CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  User, BookOpen, Briefcase, Award, Globe, Link2,
  Plus, Pencil, Trash2, GraduationCap, FlaskConical,
} from "lucide-react";
import { toast } from "sonner";

// ── helpers ──────────────────────────────────────────────────
function initials(first?: string | null, last?: string | null) {
  return `${first?.[0] ?? ""}${last?.[0] ?? ""}`.toUpperCase() || "?";
}

// ── sub-section wrapper ───────────────────────────────────────
function Section({
  title, icon: Icon, children, action,
}: {
  title: string;
  icon: React.ElementType;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          <Icon className="h-4 w-4" />
          {title}
        </div>
        {action}
      </div>
      <Separator />
      {children}
    </div>
  );
}

// ── empty placeholder ─────────────────────────────────────────
function Empty({ label }: { label: string }) {
  return <p className="text-sm text-muted-foreground italic py-2">{label}</p>;
}

// ═════════════════════════════════════════════════════════════
export default function TeacherProfilePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const qc = useQueryClient();

  // ── profile data ──────────────────────────────────────────
  const { data: profile } = useQuery({
    queryKey: ["teacher-profile", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", user!.id)
        .single();
      return data;
    },
    enabled: !!user,
  });

  const { data: teacherProfile } = useQuery({
    queryKey: ["teacher-profile-ext", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_profiles")
        .select(`
          *,
          faculty:faculties(id, name_tg, name_ru),
          department:departments(id, name_tg, name_ru)
        `)
        .eq("user_id", user!.id)
        .maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  const { data: educations = [] } = useQuery({
    queryKey: ["teacher-educations", teacherProfile?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_educations")
        .select("*")
        .eq("teacher_id", teacherProfile!.id)
        .order("end_year", { ascending: false });
      return data ?? [];
    },
    enabled: !!teacherProfile?.id,
  });

  const { data: experiences = [] } = useQuery({
    queryKey: ["teacher-experiences", teacherProfile?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_experiences")
        .select("*")
        .eq("teacher_id", teacherProfile!.id)
        .order("start_date", { ascending: false });
      return data ?? [];
    },
    enabled: !!teacherProfile?.id,
  });

  const { data: publications = [] } = useQuery({
    queryKey: ["teacher-publications", teacherProfile?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_publications")
        .select("*")
        .eq("teacher_id", teacherProfile!.id)
        .order("year", { ascending: false });
      return data ?? [];
    },
    enabled: !!teacherProfile?.id,
  });

  const { data: awards = [] } = useQuery({
    queryKey: ["teacher-awards", teacherProfile?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_awards")
        .select("*")
        .eq("teacher_id", teacherProfile!.id)
        .order("year", { ascending: false });
      return data ?? [];
    },
    enabled: !!teacherProfile?.id,
  });

  const { data: skills = [] } = useQuery({
    queryKey: ["teacher-skills", teacherProfile?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_skills")
        .select("*")
        .eq("teacher_id", teacherProfile!.id);
      return data ?? [];
    },
    enabled: !!teacherProfile?.id,
  });

  const { data: languages = [] } = useQuery({
    queryKey: ["teacher-languages", teacherProfile?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_languages")
        .select("*")
        .eq("teacher_id", teacherProfile!.id);
      return data ?? [];
    },
    enabled: !!teacherProfile?.id,
  });

  const { data: links = [] } = useQuery({
    queryKey: ["teacher-links", teacherProfile?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_links")
        .select("*")
        .eq("teacher_id", teacherProfile!.id);
      return data ?? [];
    },
    enabled: !!teacherProfile?.id,
  });

  // ── dialog states ─────────────────────────────────────────
  const [eduDialog, setEduDialog] = useState(false);
  const [expDialog, setExpDialog] = useState(false);
  const [pubDialog, setPubDialog] = useState(false);
  const [awardsDialog, setAwardsDialog] = useState(false);
  const [skillDialog, setSkillDialog] = useState(false);
  const [langDialog, setLangDialog] = useState(false);
  const [linkDialog, setLinkDialog] = useState(false);

  // ── upsert teacher_profile if not exists ──────────────────
  const ensureProfile = async () => {
    if (teacherProfile?.id) return teacherProfile.id;
    const { data, error } = await supabase
      .from("teacher_profiles")
      .insert({ user_id: user!.id })
      .select("id")
      .single();
    if (error) throw error;
    qc.invalidateQueries({ queryKey: ["teacher-profile-ext"] });
    return data.id;
  };

  // ── mutations ─────────────────────────────────────────────
  function useInsertMutation(table: string, queryKey: string) {
    return useMutation({
      mutationFn: async (values: Record<string, unknown>) => {
        const tpId = await ensureProfile();
        const { error } = await supabase.from(table).insert({ teacher_id: tpId, ...values });
        if (error) throw error;
      },
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: [queryKey] });
        toast.success(t("common.success"));
      },
      onError: () => toast.error(t("common.error")),
    });
  }

  function useDeleteMutation(table: string, queryKey: string) {
    return useMutation({
      mutationFn: async (id: string) => {
        const { error } = await supabase.from(table).delete().eq("id", id);
        if (error) throw error;
      },
      onSuccess: () => qc.invalidateQueries({ queryKey: [queryKey] }),
      onError: () => toast.error(t("common.error")),
    });
  }

  const addEdu    = useInsertMutation("teacher_educations",    "teacher-educations");
  const delEdu    = useDeleteMutation("teacher_educations",    "teacher-educations");
  const addExp    = useInsertMutation("teacher_experiences",   "teacher-experiences");
  const delExp    = useDeleteMutation("teacher_experiences",   "teacher-experiences");
  const addPub    = useInsertMutation("teacher_publications",  "teacher-publications");
  const delPub    = useDeleteMutation("teacher_publications",  "teacher-publications");
  const addAward  = useInsertMutation("teacher_awards",        "teacher-awards");
  const delAward  = useDeleteMutation("teacher_awards",        "teacher-awards");
  const addSkill  = useInsertMutation("teacher_skills",        "teacher-skills");
  const delSkill  = useDeleteMutation("teacher_skills",        "teacher-skills");
  const addLang   = useInsertMutation("teacher_languages",     "teacher-languages");
  const delLang   = useDeleteMutation("teacher_languages",     "teacher-languages");
  const addLink   = useInsertMutation("teacher_links",         "teacher-links");
  const delLink   = useDeleteMutation("teacher_links",         "teacher-links");

  // ── form states ───────────────────────────────────────────
  const [eduForm, setEduForm]   = useState({ institution: "", degree: "", field: "", start_year: "", end_year: "" });
  const [expForm, setExpForm]   = useState({ organization: "", position: "", start_date: "", end_date: "", description: "" });
  const [pubForm, setPubForm]   = useState({ title: "", journal: "", year: "", doi: "", url: "" });
  const [awardForm, setAwardForm] = useState({ title: "", issuer: "", year: "", description: "" });
  const [skillForm, setSkillForm] = useState({ skill: "", level: "intermediate" });
  const [langForm, setLangForm]   = useState({ language: "", proficiency: "B2" });
  const [linkForm, setLinkForm]   = useState({ platform: "linkedin", url: "" });

  const degreeLabel: Record<string, string> = {
    none: "—", bachelor: "Бакалавр", specialist: "Мутахассис",
    master: "Магистр", phd: "PhD / Номзад", professor: "Профессор",
  };

  // ─────────────────────────────────────────────────────────
  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      {/* ── HEADER ── */}
      <Card>
        <CardContent className="flex flex-col sm:flex-row items-center sm:items-start gap-6 pt-6">
          <Avatar className="h-24 w-24 text-2xl">
            <AvatarImage src={profile?.avatar_url ?? undefined} />
            <AvatarFallback className="bg-primary text-primary-foreground">
              {initials(profile?.first_name, profile?.last_name)}
            </AvatarFallback>
          </Avatar>

          <div className="flex-1 space-y-1 text-center sm:text-left">
            <h1 className="text-2xl font-bold">
              {profile?.last_name} {profile?.first_name} {profile?.middle_name}
            </h1>
            <p className="text-muted-foreground">{profile?.email}</p>
            {profile?.phone && <p className="text-sm text-muted-foreground">{profile.phone}</p>}

            <div className="flex flex-wrap gap-2 justify-center sm:justify-start pt-2">
              {teacherProfile?.position && (
                <Badge variant="secondary">{teacherProfile.position}</Badge>
              )}
              {teacherProfile?.academic_degree && teacherProfile.academic_degree !== "none" && (
                <Badge>{degreeLabel[teacherProfile.academic_degree] ?? teacherProfile.academic_degree}</Badge>
              )}
              {teacherProfile?.faculty && (
                <Badge variant="outline">{teacherProfile.faculty.name_tg}</Badge>
              )}
              {teacherProfile?.department && (
                <Badge variant="outline">{teacherProfile.department.name_tg}</Badge>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── TABS ── */}
      <Tabs defaultValue="education">
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="education"><GraduationCap className="h-3.5 w-3.5 mr-1" />Таҳсилот</TabsTrigger>
          <TabsTrigger value="experience"><Briefcase className="h-3.5 w-3.5 mr-1" />Таҷриба</TabsTrigger>
          <TabsTrigger value="publications"><BookOpen className="h-3.5 w-3.5 mr-1" />Нашрияҳо</TabsTrigger>
          <TabsTrigger value="awards"><Award className="h-3.5 w-3.5 mr-1" />Мукофотҳо</TabsTrigger>
          <TabsTrigger value="skills"><FlaskConical className="h-3.5 w-3.5 mr-1" />Малакаҳо</TabsTrigger>
          <TabsTrigger value="languages"><Globe className="h-3.5 w-3.5 mr-1" />Забонҳо</TabsTrigger>
          <TabsTrigger value="links"><Link2 className="h-3.5 w-3.5 mr-1" />Ҳаволаҳо</TabsTrigger>
        </TabsList>

        {/* EDUCATION */}
        <TabsContent value="education">
          <Card><CardContent className="pt-6">
            <Section title="Таҳсилот" icon={GraduationCap}
              action={<Button size="sm" variant="outline" onClick={() => setEduDialog(true)}><Plus className="h-3.5 w-3.5 mr-1" />Илова</Button>}>
              {educations.length === 0 ? <Empty label="Маълумот илова нашудааст" /> :
                <div className="space-y-3">
                  {educations.map((e) => (
                    <div key={e.id} className="flex items-start justify-between p-3 rounded-md border bg-muted/30">
                      <div>
                        <p className="font-medium">{e.degree} — {e.institution}</p>
                        {e.field && <p className="text-sm text-muted-foreground">{e.field}</p>}
                        <p className="text-xs text-muted-foreground">{e.start_year} – {e.end_year ?? "…"}</p>
                      </div>
                      <Button size="icon" variant="ghost" className="text-destructive h-7 w-7"
                        onClick={() => delEdu.mutate(e.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  ))}
                </div>
              }
            </Section>
          </CardContent></Card>
        </TabsContent>

        {/* EXPERIENCE */}
        <TabsContent value="experience">
          <Card><CardContent className="pt-6">
            <Section title="Таҷрибаи кор" icon={Briefcase}
              action={<Button size="sm" variant="outline" onClick={() => setExpDialog(true)}><Plus className="h-3.5 w-3.5 mr-1" />Илова</Button>}>
              {experiences.length === 0 ? <Empty label="Таҷриба илова нашудааст" /> :
                <div className="space-y-3">
                  {experiences.map((e) => (
                    <div key={e.id} className="flex items-start justify-between p-3 rounded-md border bg-muted/30">
                      <div>
                        <p className="font-medium">{e.position} — {e.organization}</p>
                        {e.description && <p className="text-sm text-muted-foreground">{e.description}</p>}
                        <p className="text-xs text-muted-foreground">
                          {e.start_date?.slice(0, 7)} – {e.is_current ? "ҳозир" : e.end_date?.slice(0, 7) ?? "—"}
                        </p>
                      </div>
                      <Button size="icon" variant="ghost" className="text-destructive h-7 w-7"
                        onClick={() => delExp.mutate(e.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  ))}
                </div>
              }
            </Section>
          </CardContent></Card>
        </TabsContent>

        {/* PUBLICATIONS */}
        <TabsContent value="publications">
          <Card><CardContent className="pt-6">
            <Section title="Нашрияҳо" icon={BookOpen}
              action={<Button size="sm" variant="outline" onClick={() => setPubDialog(true)}><Plus className="h-3.5 w-3.5 mr-1" />Илова</Button>}>
              {publications.length === 0 ? <Empty label="Нашрия илова нашудааст" /> :
                <div className="space-y-3">
                  {publications.map((p) => (
                    <div key={p.id} className="flex items-start justify-between p-3 rounded-md border bg-muted/30">
                      <div>
                        <p className="font-medium">{p.title}</p>
                        {p.journal && <p className="text-sm text-muted-foreground">{p.journal}</p>}
                        <div className="flex gap-3 text-xs text-muted-foreground">
                          {p.year && <span>{p.year}</span>}
                          {p.doi && <a href={`https://doi.org/${p.doi}`} target="_blank" rel="noreferrer" className="text-primary underline">DOI</a>}
                          {p.url && <a href={p.url} target="_blank" rel="noreferrer" className="text-primary underline">Ҳавола</a>}
                        </div>
                      </div>
                      <Button size="icon" variant="ghost" className="text-destructive h-7 w-7"
                        onClick={() => delPub.mutate(p.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  ))}
                </div>
              }
            </Section>
          </CardContent></Card>
        </TabsContent>

        {/* AWARDS */}
        <TabsContent value="awards">
          <Card><CardContent className="pt-6">
            <Section title="Мукофотҳо" icon={Award}
              action={<Button size="sm" variant="outline" onClick={() => setAwardsDialog(true)}><Plus className="h-3.5 w-3.5 mr-1" />Илова</Button>}>
              {awards.length === 0 ? <Empty label="Мукофот илова нашудааст" /> :
                <div className="space-y-3">
                  {awards.map((a) => (
                    <div key={a.id} className="flex items-start justify-between p-3 rounded-md border bg-muted/30">
                      <div>
                        <p className="font-medium">{a.title}</p>
                        {a.issuer && <p className="text-sm text-muted-foreground">{a.issuer}</p>}
                        {a.year && <p className="text-xs text-muted-foreground">{a.year}</p>}
                      </div>
                      <Button size="icon" variant="ghost" className="text-destructive h-7 w-7"
                        onClick={() => delAward.mutate(a.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  ))}
                </div>
              }
            </Section>
          </CardContent></Card>
        </TabsContent>

        {/* SKILLS */}
        <TabsContent value="skills">
          <Card><CardContent className="pt-6">
            <Section title="Малакаҳо" icon={FlaskConical}
              action={<Button size="sm" variant="outline" onClick={() => setSkillDialog(true)}><Plus className="h-3.5 w-3.5 mr-1" />Илова</Button>}>
              {skills.length === 0 ? <Empty label="Малака илова нашудааст" /> :
                <div className="flex flex-wrap gap-2">
                  {skills.map((s) => (
                    <Badge key={s.id} variant="secondary" className="gap-1 pr-1">
                      {s.skill}
                      {s.level && <span className="text-muted-foreground text-xs">({s.level})</span>}
                      <button onClick={() => delSkill.mutate(s.id)} className="ml-1 text-destructive hover:opacity-70">×</button>
                    </Badge>
                  ))}
                </div>
              }
            </Section>
          </CardContent></Card>
        </TabsContent>

        {/* LANGUAGES */}
        <TabsContent value="languages">
          <Card><CardContent className="pt-6">
            <Section title="Забонҳо" icon={Globe}
              action={<Button size="sm" variant="outline" onClick={() => setLangDialog(true)}><Plus className="h-3.5 w-3.5 mr-1" />Илова</Button>}>
              {languages.length === 0 ? <Empty label="Забон илова нашудааст" /> :
                <div className="flex flex-wrap gap-2">
                  {languages.map((l) => (
                    <Badge key={l.id} variant="outline" className="gap-1 pr-1">
                      {l.language} <span className="text-muted-foreground text-xs">({l.proficiency})</span>
                      <button onClick={() => delLang.mutate(l.id)} className="ml-1 text-destructive hover:opacity-70">×</button>
                    </Badge>
                  ))}
                </div>
              }
            </Section>
          </CardContent></Card>
        </TabsContent>

        {/* LINKS */}
        <TabsContent value="links">
          <Card><CardContent className="pt-6">
            <Section title="Ҳаволаҳо" icon={Link2}
              action={<Button size="sm" variant="outline" onClick={() => setLinkDialog(true)}><Plus className="h-3.5 w-3.5 mr-1" />Илова</Button>}>
              {links.length === 0 ? <Empty label="Ҳавола илова нашудааст" /> :
                <div className="space-y-2">
                  {links.map((l) => (
                    <div key={l.id} className="flex items-center justify-between p-2 rounded border">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="capitalize">{l.platform}</Badge>
                        <a href={l.url} target="_blank" rel="noreferrer" className="text-sm text-primary underline truncate max-w-xs">{l.url}</a>
                      </div>
                      <Button size="icon" variant="ghost" className="text-destructive h-7 w-7"
                        onClick={() => delLink.mutate(l.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  ))}
                </div>
              }
            </Section>
          </CardContent></Card>
        </TabsContent>
      </Tabs>

      {/* ═══════════════ DIALOGS ═══════════════ */}

      {/* Education */}
      <Dialog open={eduDialog} onOpenChange={setEduDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Таҳсилот илова кардан</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Муассиса *</Label><Input value={eduForm.institution} onChange={e => setEduForm(p => ({ ...p, institution: e.target.value }))} /></div>
            <div><Label>Дараҷа *</Label><Input value={eduForm.degree} onChange={e => setEduForm(p => ({ ...p, degree: e.target.value }))} placeholder="Бакалавр, Магистр…" /></div>
            <div><Label>Ихтисос</Label><Input value={eduForm.field} onChange={e => setEduForm(p => ({ ...p, field: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Соли оғоз</Label><Input type="number" value={eduForm.start_year} onChange={e => setEduForm(p => ({ ...p, start_year: e.target.value }))} /></div>
              <div><Label>Соли хатм</Label><Input type="number" value={eduForm.end_year} onChange={e => setEduForm(p => ({ ...p, end_year: e.target.value }))} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEduDialog(false)}>Бекор</Button>
            <Button onClick={() => {
              if (!eduForm.institution || !eduForm.degree) return;
              addEdu.mutate({ ...eduForm, start_year: eduForm.start_year ? +eduForm.start_year : null, end_year: eduForm.end_year ? +eduForm.end_year : null });
              setEduDialog(false);
              setEduForm({ institution: "", degree: "", field: "", start_year: "", end_year: "" });
            }}>Захира</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Experience */}
      <Dialog open={expDialog} onOpenChange={setExpDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Таҷриба илова кардан</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Ташкилот *</Label><Input value={expForm.organization} onChange={e => setExpForm(p => ({ ...p, organization: e.target.value }))} /></div>
            <div><Label>Вазифа *</Label><Input value={expForm.position} onChange={e => setExpForm(p => ({ ...p, position: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Аз сана</Label><Input type="date" value={expForm.start_date} onChange={e => setExpForm(p => ({ ...p, start_date: e.target.value }))} /></div>
              <div><Label>То сана</Label><Input type="date" value={expForm.end_date} onChange={e => setExpForm(p => ({ ...p, end_date: e.target.value }))} /></div>
            </div>
            <div><Label>Тавсиф</Label><Textarea value={expForm.description} onChange={e => setExpForm(p => ({ ...p, description: e.target.value }))} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setExpDialog(false)}>Бекор</Button>
            <Button onClick={() => {
              if (!expForm.organization || !expForm.position) return;
              addExp.mutate(expForm);
              setExpDialog(false);
              setExpForm({ organization: "", position: "", start_date: "", end_date: "", description: "" });
            }}>Захира</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Publication */}
      <Dialog open={pubDialog} onOpenChange={setPubDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Нашрия илова кардан</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Унвон *</Label><Input value={pubForm.title} onChange={e => setPubForm(p => ({ ...p, title: e.target.value }))} /></div>
            <div><Label>Маҷалла</Label><Input value={pubForm.journal} onChange={e => setPubForm(p => ({ ...p, journal: e.target.value }))} /></div>
            <div className="grid grid-cols-3 gap-2">
              <div><Label>Сол</Label><Input type="number" value={pubForm.year} onChange={e => setPubForm(p => ({ ...p, year: e.target.value }))} /></div>
              <div><Label>DOI</Label><Input value={pubForm.doi} onChange={e => setPubForm(p => ({ ...p, doi: e.target.value }))} /></div>
              <div><Label>URL</Label><Input value={pubForm.url} onChange={e => setPubForm(p => ({ ...p, url: e.target.value }))} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPubDialog(false)}>Бекор</Button>
            <Button onClick={() => {
              if (!pubForm.title) return;
              addPub.mutate({ ...pubForm, year: pubForm.year ? +pubForm.year : null });
              setPubDialog(false);
              setPubForm({ title: "", journal: "", year: "", doi: "", url: "" });
            }}>Захира</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Award */}
      <Dialog open={awardsDialog} onOpenChange={setAwardsDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Мукофот илова кардан</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Унвон *</Label><Input value={awardForm.title} onChange={e => setAwardForm(p => ({ ...p, title: e.target.value }))} /></div>
            <div><Label>Додашуда аз ҷониби</Label><Input value={awardForm.issuer} onChange={e => setAwardForm(p => ({ ...p, issuer: e.target.value }))} /></div>
            <div><Label>Сол</Label><Input type="number" value={awardForm.year} onChange={e => setAwardForm(p => ({ ...p, year: e.target.value }))} /></div>
            <div><Label>Тавсиф</Label><Textarea value={awardForm.description} onChange={e => setAwardForm(p => ({ ...p, description: e.target.value }))} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAwardsDialog(false)}>Бекор</Button>
            <Button onClick={() => {
              if (!awardForm.title) return;
              addAward.mutate({ ...awardForm, year: awardForm.year ? +awardForm.year : null });
              setAwardsDialog(false);
              setAwardForm({ title: "", issuer: "", year: "", description: "" });
            }}>Захира</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Skill */}
      <Dialog open={skillDialog} onOpenChange={setSkillDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Малака илова кардан</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Малака *</Label><Input value={skillForm.skill} onChange={e => setSkillForm(p => ({ ...p, skill: e.target.value }))} placeholder="Python, LaTeX, MATLAB…" /></div>
            <div>
              <Label>Сатҳ</Label>
              <select className="w-full mt-1 border rounded-md px-3 py-2 text-sm bg-background"
                value={skillForm.level} onChange={e => setSkillForm(p => ({ ...p, level: e.target.value }))}>
                <option value="beginner">Навомӯз</option>
                <option value="intermediate">Миёна</option>
                <option value="advanced">Баланд</option>
                <option value="expert">Коршинос</option>
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSkillDialog(false)}>Бекор</Button>
            <Button onClick={() => {
              if (!skillForm.skill) return;
              addSkill.mutate(skillForm);
              setSkillDialog(false);
              setSkillForm({ skill: "", level: "intermediate" });
            }}>Захира</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Language */}
      <Dialog open={langDialog} onOpenChange={setLangDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Забон илова кардан</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Забон *</Label><Input value={langForm.language} onChange={e => setLangForm(p => ({ ...p, language: e.target.value }))} placeholder="Тоҷикӣ, Русӣ, Англисӣ…" /></div>
            <div>
              <Label>Сатҳ</Label>
              <select className="w-full mt-1 border rounded-md px-3 py-2 text-sm bg-background"
                value={langForm.proficiency} onChange={e => setLangForm(p => ({ ...p, proficiency: e.target.value }))}>
                {["A1","A2","B1","B2","C1","C2","native"].map(l => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLangDialog(false)}>Бекор</Button>
            <Button onClick={() => {
              if (!langForm.language) return;
              addLang.mutate(langForm);
              setLangDialog(false);
              setLangForm({ language: "", proficiency: "B2" });
            }}>Захира</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Link */}
      <Dialog open={linkDialog} onOpenChange={setLinkDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Ҳавола илова кардан</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Платформа</Label>
              <select className="w-full mt-1 border rounded-md px-3 py-2 text-sm bg-background"
                value={linkForm.platform} onChange={e => setLinkForm(p => ({ ...p, platform: e.target.value }))}>
                {["linkedin","orcid","researchgate","github","google_scholar","other"].map(pl =>
                  <option key={pl} value={pl}>{pl}</option>)}
              </select>
            </div>
            <div><Label>URL *</Label><Input value={linkForm.url} onChange={e => setLinkForm(p => ({ ...p, url: e.target.value }))} placeholder="https://…" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLinkDialog(false)}>Бекор</Button>
            <Button onClick={() => {
              if (!linkForm.url) return;
              addLink.mutate(linkForm);
              setLinkDialog(false);
              setLinkForm({ platform: "linkedin", url: "" });
            }}>Захира</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
