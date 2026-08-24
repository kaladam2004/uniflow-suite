import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ProfileHero } from "@/components/profile360/Hero";
import { Panel, PillTabs, KpiTile, Chip, EmptyBlock, ACCENT, type TimelineEntry, type AccentKey } from "@/components/profile360/primitives";
import { exportProfilePdf, type ProfilePdfSection } from "@/lib/exportProfilePdf";
import {
  BookOpen, Briefcase, Award, Globe, Link2,
  Plus, Trash2, GraduationCap, FlaskConical, User, Loader2, ExternalLink,
  Shield, KeyRound, Check, AlertCircle, Mail, Phone,
} from "lucide-react";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/confirmDialog";

interface Education { id: string; institution: string; degree: string; field: string | null; start_year: number | null; end_year: number | null }
interface Experience { id: string; organization: string; position: string; start_date: string | null; end_date: string | null; is_current: boolean; description: string | null }
interface Publication { id: string; title: string; journal: string | null; year: number | null; doi: string | null }
interface AwardRow { id: string; title: string; issuer: string | null; year: number | null; description: string | null }
interface Skill { id: string; skill: string; level: string | null }
interface LanguageRow { id: string; language: string; proficiency: string | null }
interface LinkRow { id: string; platform: string; url: string }

export default function ProfilePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const qc = useQueryClient();

  const degreeLabel: Record<string, string> = {
    none: t('profilePage.degreeNone'),
    bachelor: t('profilePage.degreeBachelor'),
    specialist: t('profilePage.degreeSpecialist'),
    master: t('profilePage.degreeMaster'),
    phd: t('profilePage.degreePhd'),
    professor: t('profilePage.degreeProfessor'),
  };

  const TABS = [
    { key: "profile",      label: t('profilePage.tabProfile'),      icon: User },
    { key: "education",    label: t('profilePage.tabEducation'),     icon: GraduationCap },
    { key: "experience",   label: t('profilePage.tabExperience'),    icon: Briefcase },
    { key: "publications", label: t('profilePage.tabPublications'),  icon: BookOpen },
    { key: "awards",       label: t('profilePage.tabAwards'),        icon: Award },
    { key: "skills",       label: t('profilePage.tabSkills'),        icon: FlaskConical },
    { key: "languages",    label: t('profilePage.tabLanguages'),     icon: Globe },
    { key: "links",        label: t('profilePage.tabLinks'),         icon: Link2 },
    { key: "security",     label: t('profilePage.tabSecurity'),      icon: Shield },
  ];

  const targetId = user?.id;

  const { data: profile } = useQuery({
    queryKey: ["profile", targetId],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("*").eq("user_id", targetId!).single();
      return data;
    },
    enabled: !!targetId,
  });

  const { data: teacherProfile } = useQuery({
    queryKey: ["teacher-profile", targetId],
    queryFn: async () => {
      const cols = "*, faculty:faculties(name_tg), department:departments(name_tg)";
      const { data } = await supabase.from("teacher_profiles").select(cols).eq("user_id", targetId!).maybeSingle();
      if (data) return data;
      // Every role lands on this page for their own "profile" — not just
      // teachers — but education/experience/publications/etc. are all keyed
      // by teacher_profiles.id. Provision that row on first visit so a
      // curator (or any other non-teaching role) can actually fill out and
      // save their profile, not just look at an inert form.
      const { data: created, error } = await supabase.from("teacher_profiles").upsert({ user_id: targetId! }, { onConflict: "user_id" }).select(cols).single();
      if (error) throw error;
      return created;
    },
    enabled: !!targetId,
  });

  const { data: educations = [] } = useQuery({
    queryKey: ["teacher-educations", teacherProfile?.id],
    queryFn: async (): Promise<Education[]> => {
      const { data } = await supabase.from("teacher_educations").select("*").eq("teacher_id", teacherProfile!.id).order("start_year", { ascending: false });
      return (data ?? []) as Education[];
    },
    enabled: !!teacherProfile?.id,
  });

  const { data: experiences = [] } = useQuery({
    queryKey: ["teacher-experiences", teacherProfile?.id],
    queryFn: async (): Promise<Experience[]> => {
      const { data } = await supabase.from("teacher_experiences").select("*").eq("teacher_id", teacherProfile!.id).order("start_date", { ascending: false });
      return (data ?? []) as Experience[];
    },
    enabled: !!teacherProfile?.id,
  });

  const { data: publications = [] } = useQuery({
    queryKey: ["teacher-publications", teacherProfile?.id],
    queryFn: async (): Promise<Publication[]> => {
      const { data } = await supabase.from("teacher_publications").select("*").eq("teacher_id", teacherProfile!.id).order("year", { ascending: false });
      return (data ?? []) as Publication[];
    },
    enabled: !!teacherProfile?.id,
  });

  const { data: awards = [] } = useQuery({
    queryKey: ["teacher-awards", teacherProfile?.id],
    queryFn: async (): Promise<AwardRow[]> => {
      const { data } = await supabase.from("teacher_awards").select("*").eq("teacher_id", teacherProfile!.id);
      return (data ?? []) as AwardRow[];
    },
    enabled: !!teacherProfile?.id,
  });

  const { data: skills = [] } = useQuery({
    queryKey: ["teacher-skills", teacherProfile?.id],
    queryFn: async (): Promise<Skill[]> => {
      const { data } = await supabase.from("teacher_skills").select("*").eq("teacher_id", teacherProfile!.id);
      return (data ?? []) as Skill[];
    },
    enabled: !!teacherProfile?.id,
  });

  const { data: languages = [] } = useQuery({
    queryKey: ["teacher-languages", teacherProfile?.id],
    queryFn: async (): Promise<LanguageRow[]> => {
      const { data } = await supabase.from("teacher_languages").select("*").eq("teacher_id", teacherProfile!.id);
      return (data ?? []) as LanguageRow[];
    },
    enabled: !!teacherProfile?.id,
  });

  const { data: links = [] } = useQuery({
    queryKey: ["teacher-links", teacherProfile?.id],
    queryFn: async (): Promise<LinkRow[]> => {
      const { data } = await supabase.from("teacher_links").select("*").eq("teacher_id", teacherProfile!.id);
      return (data ?? []) as LinkRow[];
    },
    enabled: !!teacherProfile?.id,
  });

  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ phone: "", position: "", specialization: "", academic_degree: "none" });
  const openEdit = () => {
    setEditForm({
      phone: profile?.phone ?? "",
      position: teacherProfile?.position ?? "",
      specialization: teacherProfile?.specialization ?? "",
      academic_degree: teacherProfile?.academic_degree ?? "none",
    });
    setEditOpen(true);
  };
  const saveEdit = useMutation({
    mutationFn: async () => {
      if (!targetId) throw new Error("Маълумот нопурра");
      const [{ error: pErr }, { error: tErr }] = await Promise.all([
        supabase.from("profiles").update({ phone: editForm.phone || null }).eq("user_id", targetId),
        supabase.from("teacher_profiles").update({
          position: editForm.position || null,
          specialization: editForm.specialization || null,
          academic_degree: editForm.academic_degree as never,
        }).eq("user_id", targetId),
      ]);
      if (pErr) throw pErr; if (tErr) throw tErr;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile", targetId] });
      qc.invalidateQueries({ queryKey: ["teacher-profile", targetId] });
      toast.success(t('profilePage.saved'));
      setEditOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const [tab, setTab] = useState("profile");
  const [eduDialog,    setEduDialog]    = useState(false);
  const [expDialog,    setExpDialog]    = useState(false);
  const [pubDialog,    setPubDialog]    = useState(false);
  const [awardsDialog, setAwardsDialog] = useState(false);
  const [skillDialog,  setSkillDialog]  = useState(false);
  const [langDialog,   setLangDialog]   = useState(false);
  const [linkDialog,   setLinkDialog]   = useState(false);

  const [eduForm,   setEduForm]   = useState({ institution: "", degree: "", field: "", start_year: "", end_year: "" });
  const [expForm,   setExpForm]   = useState({ organization: "", position: "", start_date: "", end_date: "", description: "" });
  const [pubForm,   setPubForm]   = useState({ title: "", journal: "", year: "", doi: "", url: "" });
  const [awardForm, setAwardForm] = useState({ title: "", issuer: "", year: "", description: "" });
  const [skillForm, setSkillForm] = useState({ skill: "", level: "intermediate" });
  const [langForm,  setLangForm]  = useState({ language: "", proficiency: "B2" });
  const [linkForm,  setLinkForm]  = useState({ platform: "linkedin", url: "" });

  const [pwForm, setPwForm] = useState({ next: "", confirm: "" });
  const [pwErr,  setPwErr]  = useState("");

  const mutation = (table: string, invalidate: string[]) => ({
    mutationFn: async (payload: Record<string, unknown>) => { const { error } = await supabase.from(table as never).insert({ ...payload, teacher_id: teacherProfile!.id } as never); if (error) throw error; },
    onSuccess: () => { invalidate.forEach(k => qc.invalidateQueries({ queryKey: [k, teacherProfile?.id] })); toast.success(t('profilePage.saved')); },
    onError: (e: Error) => toast.error(e.message),
  });
  const delMutation = (table: string, invalidate: string) => ({
    mutationFn: async (id: string) => { const { error } = await supabase.from(table as never).delete().eq("id", id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: [invalidate, teacherProfile?.id] }),
  });

  const addEdu   = useMutation(mutation("teacher_educations",  ["teacher-educations"]));
  const delEdu   = useMutation(delMutation("teacher_educations",  "teacher-educations"));
  const addExp   = useMutation(mutation("teacher_experiences",  ["teacher-experiences"]));
  const delExp   = useMutation(delMutation("teacher_experiences",  "teacher-experiences"));
  const addPub   = useMutation(mutation("teacher_publications", ["teacher-publications"]));
  const delPub   = useMutation(delMutation("teacher_publications", "teacher-publications"));
  const addAward = useMutation(mutation("teacher_awards",       ["teacher-awards"]));
  const delAward = useMutation(delMutation("teacher_awards",    "teacher-awards"));
  const addSkill = useMutation(mutation("teacher_skills",       ["teacher-skills"]));
  const delSkill = useMutation(delMutation("teacher_skills",    "teacher-skills"));
  const addLang  = useMutation(mutation("teacher_languages",    ["teacher-languages"]));
  const delLang  = useMutation(delMutation("teacher_languages", "teacher-languages"));
  const addLink  = useMutation(mutation("teacher_links",        ["teacher-links"]));
  const delLink  = useMutation(delMutation("teacher_links",     "teacher-links"));

  const changePw = useMutation({
    mutationFn: async () => { const { error } = await supabase.auth.updateUser({ password: pwForm.next }); if (error) throw error; },
    onSuccess: () => { toast.success(t('profilePage.pwChanged')); setPwForm({ next: "", confirm: "" }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const handlePwSubmit = () => {
    if (pwForm.next.length < 8)         { setPwErr(t('profilePage.pwErrLength')); return; }
    if (pwForm.next !== pwForm.confirm) { setPwErr(t('profilePage.pwErrMatch')); return; }
    setPwErr("");
    changePw.mutate();
  };

  if (!profile) return null;

  const fullName = `${profile.last_name ?? ""} ${profile.first_name ?? ""}`.trim();
  const headline = teacherProfile?.position
    ? `${teacherProfile.position}${teacherProfile.department?.name_tg ? " · " + teacherProfile.department.name_tg : ""}`
    : (profile.email ?? "");

  const eduEntries: TimelineEntry[] = educations.map(e => ({
    id: e.id, date: `${e.start_year ?? "—"} – ${e.end_year ?? t('profilePage.present') ?? "…"}`,
    title: `${e.degree} — ${e.institution}`, subtitle: e.field ?? undefined, accent: "violet",
  }));
  const expEntries: TimelineEntry[] = experiences.map(e => ({
    id: e.id, date: `${e.start_date?.slice(0, 7) ?? "—"} – ${e.is_current ? t('profilePage.present') : (e.end_date?.slice(0, 7) ?? "—")}`,
    title: `${e.position} — ${e.organization}`, subtitle: e.description ?? undefined, accent: "cyan",
  }));
  const pubEntries: TimelineEntry[] = publications.map(p => ({
    id: p.id, date: p.year ? String(p.year) : "—", title: p.title, subtitle: p.journal ?? undefined,
    badge: p.doi ? "DOI" : undefined, accent: "blue",
  }));
  const awardEntries: TimelineEntry[] = awards.map(a => ({
    id: a.id, date: a.year ? String(a.year) : "—", title: a.title, subtitle: a.issuer ?? a.description ?? undefined, accent: "amber",
  }));

  const handleDownloadPdf = async () => {
    const sections: ProfilePdfSection[] = [
      { title: t('profilePage.tabEducation'), columns: [{ key: "period", label: t('profilePage.eduStartYear') }, { key: "title", label: t('profilePage.eduDegree') }], rows: eduEntries.map(e => ({ period: e.date, title: e.title })) },
      { title: t('profilePage.tabExperience'), columns: [{ key: "period", label: t('profilePage.expFrom') }, { key: "title", label: t('profilePage.expPosition') }], rows: expEntries.map(e => ({ period: e.date, title: e.title })) },
      { title: t('profilePage.tabPublications'), columns: [{ key: "title", label: t('profilePage.pubTitle') }, { key: "year", label: t('profilePage.pubYear') }], rows: publications.map(p => ({ title: p.title, year: p.year ?? "—" })) },
    ];
    await exportProfilePdf({
      role: "teacher", photoUrl: profile.avatar_url, fullName, headline, idText: profile.email ?? "",
      badges: [teacherProfile?.academic_degree && teacherProfile.academic_degree !== "none" ? degreeLabel[teacherProfile.academic_degree] : null].filter((x): x is string => !!x),
      qrPayload: `SMARTUMS|PROFILE|${fullName}|${profile.email ?? ""}`,
      infoRows: [
        { label: "Email", value: profile.email ?? "" }, { label: t('profilePage.infoPhone'), value: profile.phone ?? "" },
        { label: t('profilePage.infoDepartment'), value: teacherProfile?.department?.name_tg ?? "" }, { label: t('profilePage.infoFaculty'), value: teacherProfile?.faculty?.name_tg ?? "" },
      ],
      sections,
    });
  };

  return (
    <div className="space-y-5">
      <div className="no-print space-y-5">
        <ProfileHero
          gradientFrom="hsl(221 83% 18%)" gradientTo="hsl(210 88% 42%)"
          avatarUrl={profile.avatar_url} firstName={profile.first_name} lastName={profile.last_name} middleName={profile.middle_name}
          userId={targetId} canEdit={true} onEditClick={openEdit} onDownloadPdf={handleDownloadPdf}
          onAvatarChange={() => { qc.invalidateQueries({ queryKey: ["profile", targetId] }); qc.invalidateQueries({ queryKey: ["teacher-profile", targetId] }); }}
          subtitle={<>{headline}{teacherProfile?.faculty?.name_tg ? ` · ${teacherProfile.faculty.name_tg}` : ""}</>}
          badges={<>
            {teacherProfile?.academic_degree && teacherProfile.academic_degree !== "none" && <Chip accent="violet">{degreeLabel[teacherProfile.academic_degree]}</Chip>}
          </>}
          kpis={<>
            <KpiTile label={t('profilePage.statEducation')} value={educations.length} accent="violet" icon={GraduationCap} />
            <KpiTile label={t('profilePage.statPublications')} value={publications.length} accent="blue" icon={BookOpen} />
            <KpiTile label={t('profilePage.statAwards')} value={awards.length} accent="amber" icon={Award} />
            <KpiTile label={t('profilePage.statSkills')} value={skills.length} accent="emerald" icon={FlaskConical} />
          </>}
        />

        <PillTabs items={TABS} active={tab} onChange={setTab} />

        {/* ── Profile tab ── */}
        {tab === "profile" && (
          <Panel title={t('profilePage.tabProfile')} icon={User} accent="blue">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-1">
              <InfoRow icon={User} label={t('profilePage.infoName')} value={fullName || undefined} />
              <InfoRow icon={Mail} label={t('profilePage.infoEmail')} value={profile.email} />
              <InfoRow icon={Phone} label={t('profilePage.infoPhone')} value={profile.phone} />
              <InfoRow icon={Briefcase} label={t('profilePage.infoPosition')} value={teacherProfile?.position} />
              <InfoRow icon={Briefcase} label={t('profilePage.infoDepartment')} value={teacherProfile?.department?.name_tg} />
              <InfoRow icon={Briefcase} label={t('profilePage.infoFaculty')} value={teacherProfile?.faculty?.name_tg} />
              <InfoRow icon={GraduationCap} label={t('profilePage.infoDegree')} value={teacherProfile?.academic_degree && teacherProfile.academic_degree !== "none" ? degreeLabel[teacherProfile.academic_degree] : undefined} />
              <InfoRow icon={FlaskConical} label={t('profilePage.infoSpecialization')} value={teacherProfile?.specialization} />
            </div>
            {skills.length > 0 && (
              <div className="pt-5 mt-4" style={{ borderTop: "1px solid hsl(var(--border))" }}>
                <p className="text-[10.5px] font-bold uppercase tracking-widest mb-2.5" style={{ color: "hsl(var(--muted-foreground))" }}>{t('profilePage.skillsSection')}</p>
                <div className="flex flex-wrap gap-2">
                  {skills.map(s => <Chip key={s.id} accent="emerald">{s.skill}</Chip>)}
                </div>
              </div>
            )}
          </Panel>
        )}

        {/* ── Education tab ── */}
        {tab === "education" && (
          <Panel title={t('profilePage.tabEducation')} icon={GraduationCap} accent="violet"
            actions={<AddBtn onClick={() => setEduDialog(true)} label={t('profilePage.addBtn')} />}>
            {educations.length === 0 ? <EmptyBlock text={t('profilePage.noEducation')} /> : (
              <EntryList entries={eduEntries} onDelete={async (id) => { if (await confirmDialog(t('profilePage.confirmDelEducation'))) delEdu.mutate(id); }} />
            )}
          </Panel>
        )}

        {/* ── Experience tab ── */}
        {tab === "experience" && (
          <Panel title={t('profilePage.tabExperience')} icon={Briefcase} accent="cyan"
            actions={<AddBtn onClick={() => setExpDialog(true)} label={t('profilePage.addBtn')} />}>
            {experiences.length === 0 ? <EmptyBlock text={t('profilePage.noExperience')} /> : (
              <EntryList entries={expEntries} onDelete={async (id) => { if (await confirmDialog(t('profilePage.confirmDelExperience'))) delExp.mutate(id); }} />
            )}
          </Panel>
        )}

        {/* ── Publications tab ── */}
        {tab === "publications" && (
          <Panel title={t('profilePage.tabPublications')} icon={BookOpen} accent="blue"
            actions={<AddBtn onClick={() => setPubDialog(true)} label={t('profilePage.addBtn')} />}>
            {publications.length === 0 ? <EmptyBlock text={t('profilePage.noPublications')} /> : (
              <EntryList entries={pubEntries} onDelete={async (id) => { if (await confirmDialog(t('profilePage.confirmDelPublication'))) delPub.mutate(id); }}
                renderExtra={(id) => { const p = publications.find(x => x.id === id); return p?.doi ? (
                  <a href={`https://doi.org/${p.doi}`} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}
                    className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded-full transition-opacity hover:opacity-70 flex-shrink-0" style={{ background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }}>
                    <ExternalLink className="h-2.5 w-2.5" />DOI
                  </a>
                ) : null; }} />
            )}
          </Panel>
        )}

        {/* ── Awards tab ── */}
        {tab === "awards" && (
          <Panel title={t('profilePage.tabAwards')} icon={Award} accent="amber"
            actions={<AddBtn onClick={() => setAwardsDialog(true)} label={t('profilePage.addBtn')} />}>
            {awards.length === 0 ? <EmptyBlock text={t('profilePage.noAwards')} /> : (
              <EntryList entries={awardEntries} onDelete={async (id) => { if (await confirmDialog(t('profilePage.confirmDelAward'))) delAward.mutate(id); }} />
            )}
          </Panel>
        )}

        {/* ── Skills tab ── */}
        {tab === "skills" && (
          <Panel title={t('profilePage.tabSkills')} icon={FlaskConical} accent="emerald"
            actions={<AddBtn onClick={() => setSkillDialog(true)} label={t('profilePage.addBtn')} />}>
            {skills.length === 0 ? <EmptyBlock text={t('profilePage.noSkills')} /> : (
              <div className="flex flex-wrap gap-2">
                {skills.map(s => (
                  <span key={s.id} className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-full text-[12px] font-semibold" style={{ background: "hsl(155 70% 45% / 0.12)", color: "hsl(155 65% 36%)" }}>
                    {s.skill} {s.level && <span className="opacity-70 text-[10.5px]">({s.level})</span>}
                    <button onClick={() => delSkill.mutate(s.id)} className="h-4 w-4 rounded-full flex items-center justify-center hover:bg-black/10 transition-colors">×</button>
                  </span>
                ))}
              </div>
            )}
          </Panel>
        )}

        {/* ── Languages tab ── */}
        {tab === "languages" && (
          <Panel title={t('profilePage.tabLanguages')} icon={Globe} accent="rose"
            actions={<AddBtn onClick={() => setLangDialog(true)} label={t('profilePage.addBtn')} />}>
            {languages.length === 0 ? <EmptyBlock text={t('profilePage.noLanguages')} /> : (
              <div className="flex flex-wrap gap-2">
                {languages.map(l => (
                  <span key={l.id} className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-full text-[12px] font-semibold" style={{ background: "hsl(347 85% 62% / 0.12)", color: "hsl(347 75% 50%)" }}>
                    {l.language} <span className="opacity-70 text-[10.5px]">({l.proficiency})</span>
                    <button onClick={() => delLang.mutate(l.id)} className="h-4 w-4 rounded-full flex items-center justify-center hover:bg-black/10 transition-colors">×</button>
                  </span>
                ))}
              </div>
            )}
          </Panel>
        )}

        {/* ── Links tab ── */}
        {tab === "links" && (
          <Panel title={t('profilePage.tabLinks')} icon={Link2} accent="slate"
            actions={<AddBtn onClick={() => setLinkDialog(true)} label={t('profilePage.addBtn')} />}>
            {links.length === 0 ? <EmptyBlock text={t('profilePage.noLinks')} /> : (
              <div className="space-y-2">
                {links.map(l => (
                  <div key={l.id} className="flex items-center justify-between p-3 rounded-2xl" style={{ background: "hsl(var(--muted)/0.5)" }}>
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold capitalize flex-shrink-0" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{l.platform}</span>
                      <a href={l.url} target="_blank" rel="noreferrer" className="text-[12.5px] truncate hover:opacity-70 transition-opacity" style={{ color: "hsl(217 80% 48%)" }}>{l.url}</a>
                    </div>
                    <button onClick={async () => { if (await confirmDialog(t('profilePage.confirmDelLink'))) delLink.mutate(l.id); }} className="p-1.5 rounded-lg flex-shrink-0 hover:text-rose-600 transition-colors" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        )}

        {/* ── Security tab ── */}
        {tab === "security" && (
          <Panel title={t('profilePage.tabSecurity')} icon={Shield} accent="slate">
            <div className="space-y-5 max-w-lg">
              <div className="p-4 rounded-2xl flex items-start gap-3" style={{ background: "hsl(217 91% 60% / 0.08)", border: "1px solid hsl(217 91% 60% / 0.2)" }}>
                <KeyRound className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: "hsl(217 80% 48%)" }} />
                <p className="text-[12.5px] leading-relaxed font-medium" style={{ color: "hsl(217 80% 48%)" }} dangerouslySetInnerHTML={{ __html: t('profilePage.securityHint') }} />
              </div>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('profilePage.securityTitle')}</Label>
                  <Input type="password" value={pwForm.next} onChange={e => setPwForm(p => ({ ...p, next: e.target.value }))} placeholder={t('profilePage.securityPlaceholder')} className="h-10 rounded-xl text-[13px]" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('profilePage.securityConfirm')}</Label>
                  <Input type="password" value={pwForm.confirm} onChange={e => setPwForm(p => ({ ...p, confirm: e.target.value }))} placeholder={t('profilePage.securityConfirmPlaceholder')} className="h-10 rounded-xl text-[13px]" />
                </div>
              </div>
              {pwForm.next && (
                <div className="flex flex-wrap gap-2">
                  {[
                    { ok: pwForm.next.length >= 8,   label: t('profilePage.pwCheck8') },
                    { ok: /[A-Z]/.test(pwForm.next), label: t('profilePage.pwCheckUpper') },
                    { ok: /[0-9]/.test(pwForm.next), label: t('profilePage.pwCheckNumber') },
                    { ok: pwForm.next === pwForm.confirm && pwForm.confirm.length > 0, label: t('profilePage.pwCheckMatch') },
                  ].map(({ ok, label }) => (
                    <span key={label} className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold"
                      style={ok ? { background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" } : { background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                      {ok ? <Check className="h-3 w-3" /> : <span className="w-3 h-3 rounded-full inline-block" style={{ background: "hsl(var(--border))" }} />}
                      {label}
                    </span>
                  ))}
                </div>
              )}
              {pwErr && (
                <div className="flex items-center gap-2 p-3 rounded-xl text-[13px] font-semibold" style={{ background: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" }}>
                  <AlertCircle className="h-4 w-4 flex-shrink-0" /> {pwErr}
                </div>
              )}
              <div className="flex justify-end">
                <Button onClick={handlePwSubmit} disabled={!pwForm.next || !pwForm.confirm || changePw.isPending} className="h-10 px-6 rounded-xl text-[13px] font-bold gap-2">
                  {changePw.isPending ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> {t('profilePage.pwChanging')}</> : <><KeyRound className="h-3.5 w-3.5" /> {t('profilePage.pwChangeBtn')}</>}
                </Button>
              </div>
            </div>
          </Panel>
        )}
      </div>

      {/* ── Dialogs ── */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-md rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(217 91% 60% / 0.12)" }}><User className="h-5 w-5" style={{ color: "hsl(217 80% 48%)" }} /></div>
              <DialogTitle className="text-[15px] font-bold">{t('profilePage.tabProfile')}</DialogTitle>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <FormField label={t('profilePage.infoPhone')} value={editForm.phone} onChange={v => setEditForm(p => ({ ...p, phone: v }))} />
            <FormField label={t('profilePage.infoPosition')} value={editForm.position} onChange={v => setEditForm(p => ({ ...p, position: v }))} />
            <FormField label={t('profilePage.infoSpecialization')} value={editForm.specialization} onChange={v => setEditForm(p => ({ ...p, specialization: v }))} />
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('profilePage.infoDegree')}</Label>
              <Select value={editForm.academic_degree} onValueChange={v => setEditForm(p => ({ ...p, academic_degree: v }))}>
                <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(degreeLabel).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setEditOpen(false)} className="rounded-xl text-[13px]">{t('profilePage.cancelBtn')}</Button>
            <Button className="flex-1 rounded-xl text-[13px]" disabled={saveEdit.isPending} onClick={() => saveEdit.mutate()}>
              {saveEdit.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t('profilePage.saveBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={eduDialog} onOpenChange={setEduDialog}>
        <DialogContent className="max-w-md rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(258 90% 66% / 0.12)" }}><GraduationCap className="h-5 w-5" style={{ color: "hsl(258 80% 58%)" }} /></div>
              <DialogTitle className="text-[15px] font-bold">{t('profilePage.eduDialogTitle')}</DialogTitle>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <FormField label={t('profilePage.eduInstitution')} value={eduForm.institution} onChange={v => setEduForm(p => ({ ...p, institution: v }))} />
            <FormField label={t('profilePage.eduDegree')} value={eduForm.degree} onChange={v => setEduForm(p => ({ ...p, degree: v }))} placeholder={`${t('profilePage.degreeBachelor')}, ${t('profilePage.degreeMaster')}…`} />
            <FormField label={t('profilePage.eduField')} value={eduForm.field} onChange={v => setEduForm(p => ({ ...p, field: v }))} />
            <div className="grid grid-cols-2 gap-3">
              <FormField label={t('profilePage.eduStartYear')} value={eduForm.start_year} onChange={v => setEduForm(p => ({ ...p, start_year: v }))} type="number" />
              <FormField label={t('profilePage.eduEndYear')} value={eduForm.end_year} onChange={v => setEduForm(p => ({ ...p, end_year: v }))} type="number" />
            </div>
          </div>
          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setEduDialog(false)} className="rounded-xl text-[13px]">{t('profilePage.cancelBtn')}</Button>
            <Button className="flex-1 rounded-xl text-[13px]" disabled={addEdu.isPending} onClick={() => { if (!eduForm.institution || !eduForm.degree) return toast.error(t('profilePage.eduRequired')); addEdu.mutate({ ...eduForm, start_year: eduForm.start_year ? +eduForm.start_year : null, end_year: eduForm.end_year ? +eduForm.end_year : null }, { onSuccess: () => { setEduDialog(false); setEduForm({ institution: "", degree: "", field: "", start_year: "", end_year: "" }); } }); }}>
              {addEdu.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t('profilePage.saveBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={expDialog} onOpenChange={setExpDialog}>
        <DialogContent className="max-w-md rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(190 85% 48% / 0.12)" }}><Briefcase className="h-5 w-5" style={{ color: "hsl(190 75% 36%)" }} /></div>
              <DialogTitle className="text-[15px] font-bold">{t('profilePage.expDialogTitle')}</DialogTitle>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <FormField label={t('profilePage.expOrg')} value={expForm.organization} onChange={v => setExpForm(p => ({ ...p, organization: v }))} />
            <FormField label={t('profilePage.expPosition')} value={expForm.position} onChange={v => setExpForm(p => ({ ...p, position: v }))} />
            <div className="grid grid-cols-2 gap-3">
              <FormField label={t('profilePage.expFrom')} value={expForm.start_date} onChange={v => setExpForm(p => ({ ...p, start_date: v }))} type="date" />
              <FormField label={t('profilePage.expTo')} value={expForm.end_date} onChange={v => setExpForm(p => ({ ...p, end_date: v }))} type="date" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('profilePage.expDescription')}</Label>
              <Textarea value={expForm.description} onChange={e => setExpForm(p => ({ ...p, description: e.target.value }))} rows={2} className="rounded-xl text-[13px] resize-none" />
            </div>
          </div>
          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setExpDialog(false)} className="rounded-xl text-[13px]">{t('profilePage.cancelBtn')}</Button>
            <Button className="flex-1 rounded-xl text-[13px]" disabled={addExp.isPending} onClick={() => { if (!expForm.organization || !expForm.position) return toast.error(t('profilePage.expRequired')); addExp.mutate(expForm, { onSuccess: () => { setExpDialog(false); setExpForm({ organization: "", position: "", start_date: "", end_date: "", description: "" }); } }); }}>
              {addExp.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t('profilePage.saveBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={pubDialog} onOpenChange={setPubDialog}>
        <DialogContent className="max-w-md rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(210 90% 60% / 0.12)" }}><BookOpen className="h-5 w-5" style={{ color: "hsl(210 85% 52%)" }} /></div>
              <DialogTitle className="text-[15px] font-bold">{t('profilePage.pubDialogTitle')}</DialogTitle>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <FormField label={t('profilePage.pubTitle')} value={pubForm.title} onChange={v => setPubForm(p => ({ ...p, title: v }))} />
            <FormField label={t('profilePage.pubJournal')} value={pubForm.journal} onChange={v => setPubForm(p => ({ ...p, journal: v }))} />
            <div className="grid grid-cols-2 gap-3">
              <FormField label={t('profilePage.pubYear')} value={pubForm.year} onChange={v => setPubForm(p => ({ ...p, year: v }))} type="number" />
              <FormField label="DOI" value={pubForm.doi} onChange={v => setPubForm(p => ({ ...p, doi: v }))} />
            </div>
          </div>
          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setPubDialog(false)} className="rounded-xl text-[13px]">{t('profilePage.cancelBtn')}</Button>
            <Button className="flex-1 rounded-xl text-[13px]" onClick={() => { if (!pubForm.title) return; addPub.mutate({ ...pubForm, year: pubForm.year ? +pubForm.year : null }); setPubDialog(false); setPubForm({ title: "", journal: "", year: "", doi: "", url: "" }); }}>
              {t('profilePage.saveBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={awardsDialog} onOpenChange={setAwardsDialog}>
        <DialogContent className="max-w-md rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(38 92% 55% / 0.12)" }}><Award className="h-5 w-5" style={{ color: "hsl(32 85% 42%)" }} /></div>
              <DialogTitle className="text-[15px] font-bold">{t('profilePage.awardDialogTitle')}</DialogTitle>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <FormField label={t('profilePage.awardTitle')} value={awardForm.title} onChange={v => setAwardForm(p => ({ ...p, title: v }))} />
            <FormField label={t('profilePage.awardIssuer')} value={awardForm.issuer} onChange={v => setAwardForm(p => ({ ...p, issuer: v }))} />
            <FormField label={t('profilePage.awardYear')} value={awardForm.year} onChange={v => setAwardForm(p => ({ ...p, year: v }))} type="number" />
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('profilePage.awardDesc')}</Label>
              <Textarea value={awardForm.description} onChange={e => setAwardForm(p => ({ ...p, description: e.target.value }))} rows={2} className="rounded-xl text-[13px] resize-none" />
            </div>
          </div>
          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setAwardsDialog(false)} className="rounded-xl text-[13px]">{t('profilePage.cancelBtn')}</Button>
            <Button className="flex-1 rounded-xl text-[13px]" onClick={() => { if (!awardForm.title) return; addAward.mutate({ ...awardForm, year: awardForm.year ? +awardForm.year : null }); setAwardsDialog(false); setAwardForm({ title: "", issuer: "", year: "", description: "" }); }}>
              {t('profilePage.saveBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={skillDialog} onOpenChange={setSkillDialog}>
        <DialogContent className="max-w-md rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(155 70% 45% / 0.12)" }}><FlaskConical className="h-5 w-5" style={{ color: "hsl(155 65% 36%)" }} /></div>
              <DialogTitle className="text-[15px] font-bold">{t('profilePage.skillDialogTitle')}</DialogTitle>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <FormField label={t('profilePage.skillName')} value={skillForm.skill} onChange={v => setSkillForm(p => ({ ...p, skill: v }))} placeholder="Python, LaTeX…" />
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('profilePage.skillLevel')}</Label>
              <Select value={skillForm.level} onValueChange={v => setSkillForm(p => ({ ...p, level: v }))}>
                <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="beginner">{t('profilePage.levelBeginner')}</SelectItem>
                  <SelectItem value="intermediate">{t('profilePage.levelIntermediate')}</SelectItem>
                  <SelectItem value="advanced">{t('profilePage.levelAdvanced')}</SelectItem>
                  <SelectItem value="expert">{t('profilePage.levelExpert')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setSkillDialog(false)} className="rounded-xl text-[13px]">{t('profilePage.cancelBtn')}</Button>
            <Button className="flex-1 rounded-xl text-[13px]" onClick={() => { if (!skillForm.skill) return; addSkill.mutate(skillForm); setSkillDialog(false); setSkillForm({ skill: "", level: "intermediate" }); }}>
              {t('profilePage.saveBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={langDialog} onOpenChange={setLangDialog}>
        <DialogContent className="max-w-md rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(347 85% 62% / 0.12)" }}><Globe className="h-5 w-5" style={{ color: "hsl(347 75% 50%)" }} /></div>
              <DialogTitle className="text-[15px] font-bold">{t('profilePage.langDialogTitle')}</DialogTitle>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <FormField label={t('profilePage.langName')} value={langForm.language} onChange={v => setLangForm(p => ({ ...p, language: v }))} placeholder={t('profilePage.langPlaceholder')} />
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('profilePage.langLevel')}</Label>
              <Select value={langForm.proficiency} onValueChange={v => setLangForm(p => ({ ...p, proficiency: v }))}>
                <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                <SelectContent>{["A1","A2","B1","B2","C1","C2","native"].map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setLangDialog(false)} className="rounded-xl text-[13px]">{t('profilePage.cancelBtn')}</Button>
            <Button className="flex-1 rounded-xl text-[13px]" onClick={() => { if (!langForm.language) return; addLang.mutate(langForm); setLangDialog(false); setLangForm({ language: "", proficiency: "B2" }); }}>
              {t('profilePage.saveBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={linkDialog} onOpenChange={setLinkDialog}>
        <DialogContent className="max-w-md rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(var(--muted))" }}><Link2 className="h-5 w-5" style={{ color: "hsl(var(--muted-foreground))" }} /></div>
              <DialogTitle className="text-[15px] font-bold">{t('profilePage.linkDialogTitle')}</DialogTitle>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('profilePage.linkPlatform')}</Label>
              <Select value={linkForm.platform} onValueChange={v => setLinkForm(p => ({ ...p, platform: v }))}>
                <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                <SelectContent>{["linkedin","orcid","researchgate","github","google_scholar","other"].map(pl => <SelectItem key={pl} value={pl}>{pl}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <FormField label={t('profilePage.linkUrl')} value={linkForm.url} onChange={v => setLinkForm(p => ({ ...p, url: v }))} placeholder="https://…" />
          </div>
          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setLinkDialog(false)} className="rounded-xl text-[13px]">{t('profilePage.cancelBtn')}</Button>
            <Button className="flex-1 rounded-xl text-[13px]" onClick={() => { if (!linkForm.url) return; addLink.mutate(linkForm); setLinkDialog(false); setLinkForm({ platform: "linkedin", url: "" }); }}>
              {t('profilePage.saveBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Self-profile row: unlike a third-party viewer's page, an EMPTY field is
 *  shown too (not hidden) so the owner can see exactly what's still missing
 *  and knows to fill it in via "Таҳрир". */
function InfoRow({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string | undefined | null }) {
  return (
    <div className="flex items-center gap-3 py-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
      <Icon className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
      <span className="w-32 text-[12px] flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</span>
      <span className="text-[13px] font-semibold truncate" style={value ? { color: "hsl(var(--foreground))" } : { color: "hsl(var(--muted-foreground))", fontStyle: "italic", fontWeight: 500 }}>
        {value || "Пур карда нашудааст"}
      </span>
    </div>
  );
}

function AddBtn({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button onClick={onClick} className="flex items-center gap-1.5 text-[11.5px] font-semibold px-3 py-1.5 rounded-lg transition-colors" style={{ background: "hsl(var(--muted))", color: "hsl(var(--foreground))" }}>
      <Plus className="h-3.5 w-3.5" />{label}
    </button>
  );
}

function FormField({ label, value, onChange, type = "text", placeholder }: { label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</Label>
      <Input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} className="h-10 rounded-xl text-[13px]" />
    </div>
  );
}

function EntryList({ entries, onDelete, renderExtra }: {
  entries: TimelineEntry[]; onDelete: (id: string) => void; renderExtra?: (id: string) => React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      {entries.map(e => {
        const a = ACCENT[e.accent ?? "slate" as AccentKey];
        return (
          <div key={e.id} className="group flex items-start gap-3 p-3.5 rounded-2xl transition-colors" style={{ background: "hsl(var(--muted)/0.5)" }}>
            <div className="h-2 w-2 rounded-full flex-shrink-0 mt-1.5" style={{ background: a.fg }} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{e.title}</p>
                <span className="text-[10.5px] font-mono flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>{e.date}</span>
              </div>
              {e.subtitle && <p className="text-[12px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{e.subtitle}</p>}
              {renderExtra?.(e.id) && <div className="mt-1.5">{renderExtra(e.id)}</div>}
            </div>
            <button onClick={() => onDelete(e.id)} className="p-1.5 rounded-lg flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity hover:text-rose-600" style={{ color: "hsl(var(--muted-foreground))" }}>
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
