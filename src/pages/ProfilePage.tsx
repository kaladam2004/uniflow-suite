import { useState, useRef } from "react";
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  BookOpen, Briefcase, Award, Globe, Link2,
  Plus, Trash2, GraduationCap, FlaskConical, Printer, User, Camera, Loader2, Mail,
  Shield, KeyRound, Check, AlertCircle,
} from "lucide-react";
import { toast } from "sonner";
import { initials } from "@/lib/utils";
import { confirmDialog } from "@/lib/confirmDialog";
import { cn } from "@/lib/utils";

function InfoRow({ label, value }: { label: string; value: string | undefined | null }) {
  if (!value) return null;
  return (
    <div className="flex items-center py-3 border-b border-gray-100 last:border-0">
      <span className="w-44 text-sm text-gray-400 shrink-0">{label}</span>
      <span className="text-sm font-medium text-gray-800">{value}</span>
    </div>
  );
}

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
    { key: "profile",      label: t('profilePage.tabProfile'),      icon: <User className="h-4 w-4" /> },
    { key: "education",    label: t('profilePage.tabEducation'),     icon: <GraduationCap className="h-4 w-4" /> },
    { key: "experience",   label: t('profilePage.tabExperience'),    icon: <Briefcase className="h-4 w-4" /> },
    { key: "publications", label: t('profilePage.tabPublications'),  icon: <BookOpen className="h-4 w-4" /> },
    { key: "awards",       label: t('profilePage.tabAwards'),        icon: <Award className="h-4 w-4" /> },
    { key: "skills",       label: t('profilePage.tabSkills'),        icon: <FlaskConical className="h-4 w-4" /> },
    { key: "languages",    label: t('profilePage.tabLanguages'),     icon: <Globe className="h-4 w-4" /> },
    { key: "links",        label: t('profilePage.tabLinks'),         icon: <Link2 className="h-4 w-4" /> },
    { key: "security",     label: t('profilePage.tabSecurity'),      icon: <Shield className="h-4 w-4" /> },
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
      const { data } = await supabase.from("teacher_profiles").select("*, faculty:faculties(name_tg), department:departments(name_tg)").eq("user_id", targetId!).maybeSingle();
      return data;
    },
    enabled: !!targetId,
  });

  const { data: educations = [] } = useQuery({
    queryKey: ["teacher-educations", teacherProfile?.id],
    queryFn: async () => {
      const { data } = await supabase.from("teacher_educations").select("*").eq("teacher_id", teacherProfile!.id).order("start_year", { ascending: false });
      return data ?? [];
    },
    enabled: !!teacherProfile?.id,
  });

  const { data: experiences = [] } = useQuery({
    queryKey: ["teacher-experiences", teacherProfile?.id],
    queryFn: async () => {
      const { data } = await supabase.from("teacher_experiences").select("*").eq("teacher_id", teacherProfile!.id).order("start_date", { ascending: false });
      return data ?? [];
    },
    enabled: !!teacherProfile?.id,
  });

  const { data: publications = [] } = useQuery({
    queryKey: ["teacher-publications", teacherProfile?.id],
    queryFn: async () => {
      const { data } = await supabase.from("teacher_publications").select("*").eq("teacher_id", teacherProfile!.id).order("year", { ascending: false });
      return data ?? [];
    },
    enabled: !!teacherProfile?.id,
  });

  const { data: awards = [] } = useQuery({
    queryKey: ["teacher-awards", teacherProfile?.id],
    queryFn: async () => {
      const { data } = await supabase.from("teacher_awards").select("*").eq("teacher_id", teacherProfile!.id);
      return data ?? [];
    },
    enabled: !!teacherProfile?.id,
  });

  const { data: skills = [] } = useQuery({
    queryKey: ["teacher-skills", teacherProfile?.id],
    queryFn: async () => {
      const { data } = await supabase.from("teacher_skills").select("*").eq("teacher_id", teacherProfile!.id);
      return data ?? [];
    },
    enabled: !!teacherProfile?.id,
  });

  const { data: languages = [] } = useQuery({
    queryKey: ["teacher-languages", teacherProfile?.id],
    queryFn: async () => {
      const { data } = await supabase.from("teacher_languages").select("*").eq("teacher_id", teacherProfile!.id);
      return data ?? [];
    },
    enabled: !!teacherProfile?.id,
  });

  const { data: links = [] } = useQuery({
    queryKey: ["teacher-links", teacherProfile?.id],
    queryFn: async () => {
      const { data } = await supabase.from("teacher_links").select("*").eq("teacher_id", teacherProfile!.id);
      return data ?? [];
    },
    enabled: !!teacherProfile?.id,
  });

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);

  const handleAvatarUpload = async (file: File) => {
    if (!user?.id) return;
    if (!file.type.startsWith("image/")) return toast.error(t('profilePage.avatarOnlyImage'));
    if (file.size > 2 * 1024 * 1024) return toast.error(t('profilePage.avatarMaxSize'));
    setAvatarUploading(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `${targetId}/avatar.${ext}`;
      const { error: upErr } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
      if (upErr) throw upErr;
      const { data: { publicUrl } } = supabase.storage.from("avatars").getPublicUrl(path);
      const { error: dbErr } = await supabase.from("profiles").update({ avatar_url: publicUrl }).eq("user_id", targetId!);
      if (dbErr) throw dbErr;
      qc.invalidateQueries({ queryKey: ["profile", targetId] });
      qc.invalidateQueries({ queryKey: ["teacher-profile", targetId] });
      toast.success(t('profilePage.avatarUpdated'));
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setAvatarUploading(false);
    }
  };

  const [activeTab, setActiveTab] = useState("profile");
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
    mutationFn: async (payload: any) => { const { error } = await supabase.from(table as any).insert({ ...payload, teacher_id: teacherProfile!.id }); if (error) throw error; },
    onSuccess: () => { invalidate.forEach(k => qc.invalidateQueries({ queryKey: [k, teacherProfile?.id] })); toast.success(t('profilePage.saved')); },
    onError: (e: any) => toast.error(e.message),
  });
  const delMutation = (table: string, invalidate: string) => ({
    mutationFn: async (id: string) => { const { error } = await supabase.from(table as any).delete().eq("id", id); if (error) throw error; },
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
    onError: (e: any) => toast.error(e.message),
  });

  const handlePwSubmit = () => {
    if (pwForm.next.length < 8)         { setPwErr(t('profilePage.pwErrLength')); return; }
    if (pwForm.next !== pwForm.confirm) { setPwErr(t('profilePage.pwErrMatch')); return; }
    setPwErr("");
    changePw.mutate();
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        {/* LinkedIn-style cover photo */}
        <div className="h-36 bg-gradient-to-r from-[#1e3a8a] to-[#3b82f6]" />

        {/* Avatar + name row */}
        <div className="px-6 pb-5">
          <div className="flex items-end justify-between -mt-12 mb-4">
            <div className="relative">
              <Avatar className="h-24 w-24 text-2xl font-bold border-4 border-white shadow-md rounded-full">
                <AvatarImage src={(profile as any)?.avatar_url ?? undefined} className="object-cover" />
                <AvatarFallback className="bg-[#1e3a8a] text-white text-2xl">{initials(profile?.first_name, profile?.last_name)}</AvatarFallback>
              </Avatar>
              <>
                <button
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={avatarUploading}
                  className="absolute bottom-1 right-1 bg-white border border-gray-200 rounded-full p-1 shadow-sm hover:bg-gray-50 transition-colors disabled:opacity-50"
                >
                  {avatarUploading ? <Loader2 className="h-3.5 w-3.5 animate-spin text-gray-500" /> : <Camera className="h-3.5 w-3.5 text-gray-500" />}
                </button>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; if (f) handleAvatarUpload(f); e.target.value = ""; }}
                />
              </>
            </div>
            <Button variant="outline" size="sm" className="shrink-0 gap-2 mb-1" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> {t('profilePage.printCv')}
            </Button>
          </div>

          <h2 className="text-xl font-bold text-gray-800">{profile?.last_name} {profile?.first_name} {(profile as any)?.middle_name}</h2>
          {teacherProfile?.position && (
            <p className="text-sm font-medium text-[#1e3a8a] mt-0.5">{teacherProfile.position}</p>
          )}
          <p className="text-sm text-gray-400 mt-0.5">{profile?.email}</p>

          <div className="flex flex-wrap gap-2 mt-3">
            {(teacherProfile as any)?.department?.name_tg && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs bg-blue-50 text-blue-700 border border-blue-100 font-medium">
                {(teacherProfile as any).department.name_tg}
              </span>
            )}
            {(teacherProfile as any)?.faculty?.name_tg && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs bg-gray-100 text-gray-600 font-medium">
                {(teacherProfile as any).faculty.name_tg}
              </span>
            )}
            {teacherProfile?.academic_degree && teacherProfile.academic_degree !== "none" && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs bg-violet-50 text-violet-700 border border-violet-100 font-medium">
                {degreeLabel[teacherProfile.academic_degree]}
              </span>
            )}
          </div>

          {/* Quick stats row */}
          <div className="flex gap-6 mt-4 pt-4 border-t border-gray-100">
            <div className="text-center">
              <div className="text-lg font-bold text-[#1e3a8a]">{(educations as any[]).length}</div>
              <div className="text-xs text-gray-400">{t('profilePage.statEducation')}</div>
            </div>
            <div className="text-center">
              <div className="text-lg font-bold text-[#1e3a8a]">{(publications as any[]).length}</div>
              <div className="text-xs text-gray-400">{t('profilePage.statPublications')}</div>
            </div>
            <div className="text-center">
              <div className="text-lg font-bold text-[#1e3a8a]">{(awards as any[]).length}</div>
              <div className="text-xs text-gray-400">{t('profilePage.statAwards')}</div>
            </div>
            <div className="text-center">
              <div className="text-lg font-bold text-[#1e3a8a]">{(skills as any[]).length}</div>
              <div className="text-xs text-gray-400">{t('profilePage.statSkills')}</div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex overflow-x-auto border-b border-gray-100">
          {TABS.map(tab => (
            <button key={tab.key} onClick={() => setActiveTab(tab.key)} className={`flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap transition-all border-b-2 ${activeTab === tab.key ? "border-[#1e3a8a] text-[#1e3a8a]" : "border-transparent text-gray-500 hover:text-gray-700"}`}>
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="p-6">

          {/* Profile tab */}
          {activeTab === "profile" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12">
              <InfoRow label={t('profilePage.infoName')}      value={`${profile?.last_name ?? ""} ${profile?.first_name ?? ""}`.trim() || undefined} />
              <InfoRow label={t('profilePage.infoEmail')}     value={profile?.email} />
              <InfoRow label={t('profilePage.infoPhone')}     value={(profile as any)?.phone} />
              <InfoRow label={t('profilePage.infoPosition')}  value={teacherProfile?.position} />
              <InfoRow label={t('profilePage.infoDepartment')} value={(teacherProfile as any)?.department?.name_tg} />
              <InfoRow label={t('profilePage.infoFaculty')}   value={(teacherProfile as any)?.faculty?.name_tg} />
              <InfoRow label={t('profilePage.infoDegree')}    value={teacherProfile?.academic_degree && teacherProfile.academic_degree !== "none" ? degreeLabel[teacherProfile.academic_degree] : undefined} />
              <InfoRow label={t('profilePage.infoWorkHours')} value="08:00 – 17:00" />
              {(skills as any[]).length > 0 && (
                <div className="pt-4 mt-2 border-t border-gray-100">
                  <p className="text-xs text-gray-400 font-semibold uppercase tracking-wide mb-2">{t('profilePage.skillsSection')}</p>
                  <div className="flex flex-wrap gap-2">
                    {(skills as any[]).map((s: any) => <span key={s.id} className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs bg-gray-100 text-gray-700 font-medium">{s.skill}</span>)}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Education tab */}
          {activeTab === "education" && (
            <div>
              <Button size="sm" variant="outline" className="mb-4" onClick={() => setEduDialog(true)}><Plus className="h-3.5 w-3.5 mr-1" />{t('profilePage.addBtn')}</Button>
              {(educations as any[]).length === 0 ? <p className="text-sm text-gray-400 italic">{t('profilePage.noEducation')}</p> :
                <div className="space-y-3">
                  {(educations as any[]).map((e: any) => (
                    <div key={e.id} className="flex items-start justify-between p-4 rounded-xl border border-gray-100 bg-gray-50">
                      <div><p className="font-medium text-gray-800">{e.degree} — {e.institution}</p>{e.field && <p className="text-sm text-gray-500">{e.field}</p>}<p className="text-xs text-gray-400 mt-1">{e.start_year} – {e.end_year ?? "…"}</p></div>
                      <button onClick={async () => { if (await confirmDialog(t('profilePage.confirmDelEducation'))) delEdu.mutate(e.id); }} className="text-red-400 hover:text-red-600 p-1"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  ))}
                </div>}
            </div>
          )}

          {/* Experience tab */}
          {activeTab === "experience" && (
            <div>
              <Button size="sm" variant="outline" className="mb-4" onClick={() => setExpDialog(true)}><Plus className="h-3.5 w-3.5 mr-1" />{t('profilePage.addBtn')}</Button>
              {(experiences as any[]).length === 0 ? <p className="text-sm text-gray-400 italic">{t('profilePage.noExperience')}</p> :
                <div className="space-y-3">
                  {(experiences as any[]).map((e: any) => (
                    <div key={e.id} className="flex items-start justify-between p-4 rounded-xl border border-gray-100 bg-gray-50">
                      <div><p className="font-medium text-gray-800">{e.position} — {e.organization}</p>{e.description && <p className="text-sm text-gray-500">{e.description}</p>}<p className="text-xs text-gray-400 mt-1">{e.start_date?.slice(0,7)} – {e.is_current ? t('profilePage.present') : e.end_date?.slice(0,7) ?? "—"}</p></div>
                      <button onClick={async () => { if (await confirmDialog(t('profilePage.confirmDelExperience'))) delExp.mutate(e.id); }} className="text-red-400 hover:text-red-600 p-1"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  ))}
                </div>}
            </div>
          )}

          {/* Publications tab */}
          {activeTab === "publications" && (
            <div>
              <Button size="sm" variant="outline" className="mb-4" onClick={() => setPubDialog(true)}><Plus className="h-3.5 w-3.5 mr-1" />{t('profilePage.addBtn')}</Button>
              {(publications as any[]).length === 0 ? <p className="text-sm text-gray-400 italic">{t('profilePage.noPublications')}</p> :
                <div className="space-y-3">
                  {(publications as any[]).map((p: any) => (
                    <div key={p.id} className="flex items-start justify-between p-4 rounded-xl border border-gray-100 bg-gray-50">
                      <div><p className="font-medium text-gray-800">{p.title}</p>{p.journal && <p className="text-sm text-gray-500">{p.journal}</p>}<div className="flex gap-3 text-xs text-gray-400 mt-1">{p.year && <span>{p.year}</span>}{p.doi && <a href={`https://doi.org/${p.doi}`} target="_blank" rel="noreferrer" className="text-[#1e3a8a] underline">DOI</a>}</div></div>
                      <button onClick={async () => { if (await confirmDialog(t('profilePage.confirmDelPublication'))) delPub.mutate(p.id); }} className="text-red-400 hover:text-red-600 p-1"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  ))}
                </div>}
            </div>
          )}

          {/* Awards tab */}
          {activeTab === "awards" && (
            <div>
              <Button size="sm" variant="outline" className="mb-4" onClick={() => setAwardsDialog(true)}><Plus className="h-3.5 w-3.5 mr-1" />{t('profilePage.addBtn')}</Button>
              {(awards as any[]).length === 0 ? <p className="text-sm text-gray-400 italic">{t('profilePage.noAwards')}</p> :
                <div className="space-y-3">
                  {(awards as any[]).map((a: any) => (
                    <div key={a.id} className="flex items-start justify-between p-4 rounded-xl border border-gray-100 bg-gray-50">
                      <div><p className="font-medium text-gray-800">{a.title}</p>{a.issuer && <p className="text-sm text-gray-500">{a.issuer}</p>}{a.year && <p className="text-xs text-gray-400 mt-1">{a.year}</p>}</div>
                      <button onClick={async () => { if (await confirmDialog(t('profilePage.confirmDelAward'))) delAward.mutate(a.id); }} className="text-red-400 hover:text-red-600 p-1"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  ))}
                </div>}
            </div>
          )}

          {/* Skills tab */}
          {activeTab === "skills" && (
            <div>
              <Button size="sm" variant="outline" className="mb-4" onClick={() => setSkillDialog(true)}><Plus className="h-3.5 w-3.5 mr-1" />{t('profilePage.addBtn')}</Button>
              {(skills as any[]).length === 0 ? <p className="text-sm text-gray-400 italic">{t('profilePage.noSkills')}</p> :
                <div className="flex flex-wrap gap-2">
                  {(skills as any[]).map((s: any) => (
                    <span key={s.id} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm bg-gray-100 text-gray-700 font-medium">
                      {s.skill} {s.level && <span className="text-gray-400 text-xs">({s.level})</span>}
                      <button onClick={() => delSkill.mutate(s.id)} className="ml-1 text-red-400 hover:text-red-600">×</button>
                    </span>
                  ))}
                </div>}
            </div>
          )}

          {/* Languages tab */}
          {activeTab === "languages" && (
            <div>
              <Button size="sm" variant="outline" className="mb-4" onClick={() => setLangDialog(true)}><Plus className="h-3.5 w-3.5 mr-1" />{t('profilePage.addBtn')}</Button>
              {(languages as any[]).length === 0 ? <p className="text-sm text-gray-400 italic">{t('profilePage.noLanguages')}</p> :
                <div className="flex flex-wrap gap-2">
                  {(languages as any[]).map((l: any) => (
                    <span key={l.id} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm bg-blue-50 text-blue-700 border border-blue-100">
                      {l.language} <span className="text-blue-400 text-xs">({l.proficiency})</span>
                      <button onClick={() => delLang.mutate(l.id)} className="ml-1 text-red-400 hover:text-red-600">×</button>
                    </span>
                  ))}
                </div>}
            </div>
          )}

          {/* Links tab */}
          {activeTab === "links" && (
            <div>
              <Button size="sm" variant="outline" className="mb-4" onClick={() => setLinkDialog(true)}><Plus className="h-3.5 w-3.5 mr-1" />{t('profilePage.addBtn')}</Button>
              {(links as any[]).length === 0 ? <p className="text-sm text-gray-400 italic">{t('profilePage.noLinks')}</p> :
                <div className="space-y-2">
                  {(links as any[]).map((l: any) => (
                    <div key={l.id} className="flex items-center justify-between p-3 rounded-xl border border-gray-100 bg-gray-50">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-gray-100 text-gray-700 capitalize">{l.platform}</span>
                        <a href={l.url} target="_blank" rel="noreferrer" className="text-sm text-[#1e3a8a] underline truncate max-w-xs">{l.url}</a>
                      </div>
                      <button onClick={async () => { if (await confirmDialog(t('profilePage.confirmDelLink'))) delLink.mutate(l.id); }} className="text-red-400 hover:text-red-600 p-1"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  ))}
                </div>}
            </div>
          )}

          {/* Security tab */}
          {activeTab === "security" && (
            <div className="space-y-6 max-w-lg">
              <div className="p-4 rounded-xl bg-blue-50 border border-blue-100 flex items-start gap-3">
                <KeyRound className="h-4 w-4 text-blue-600 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-blue-700 font-medium leading-relaxed" dangerouslySetInnerHTML={{ __html: t('profilePage.securityHint') }} />
              </div>
              <div className="space-y-4">
                <div>
                  <Label className="text-xs text-gray-500 font-semibold">{t('profilePage.securityTitle')}</Label>
                  <Input type="password" value={pwForm.next} onChange={e => setPwForm(p => ({ ...p, next: e.target.value }))} placeholder={t('profilePage.securityPlaceholder')} className="h-9 mt-1 rounded-lg border-gray-200 bg-gray-50 text-sm font-medium" />
                </div>
                <div>
                  <Label className="text-xs text-gray-500 font-semibold">{t('profilePage.securityConfirm')}</Label>
                  <Input type="password" value={pwForm.confirm} onChange={e => setPwForm(p => ({ ...p, confirm: e.target.value }))} placeholder={t('profilePage.securityConfirmPlaceholder')} className="h-9 mt-1 rounded-lg border-gray-200 bg-gray-50 text-sm font-medium" />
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
                    <span key={label} className={cn("flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border", ok ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-gray-50 border-gray-200 text-gray-400")}>
                      {ok ? <Check className="h-3 w-3" /> : <span className="w-3 h-3 rounded-full bg-gray-300 inline-block" />}
                      {label}
                    </span>
                  ))}
                </div>
              )}
              {pwErr && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 border border-rose-100 text-rose-700 text-sm font-semibold">
                  <AlertCircle className="h-4 w-4 flex-shrink-0" /> {pwErr}
                </div>
              )}
              <div className="flex justify-end">
                <Button onClick={handlePwSubmit} disabled={!pwForm.next || !pwForm.confirm || changePw.isPending} className="h-9 px-6 rounded-lg text-sm font-bold gap-2 bg-[#1e3a8a] hover:bg-[#1e4096] text-white disabled:opacity-50">
                  {changePw.isPending ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> {t('profilePage.pwChanging')}</> : <><KeyRound className="h-3.5 w-3.5" /> {t('profilePage.pwChangeBtn')}</>}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Dialogs */}
      <Dialog open={eduDialog} onOpenChange={setEduDialog}>
        <DialogContent className="rounded-2xl"><DialogHeader><DialogTitle>{t('profilePage.eduDialogTitle')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">{t('profilePage.eduInstitution')}</Label><Input className="h-9 mt-1" value={eduForm.institution} onChange={e => setEduForm(p => ({ ...p, institution: e.target.value }))} /></div>
            <div><Label className="text-xs">{t('profilePage.eduDegree')}</Label><Input className="h-9 mt-1" value={eduForm.degree} onChange={e => setEduForm(p => ({ ...p, degree: e.target.value }))} placeholder={`${t('profilePage.degreeBachelor')}, ${t('profilePage.degreeMaster')}…`} /></div>
            <div><Label className="text-xs">{t('profilePage.eduField')}</Label><Input className="h-9 mt-1" value={eduForm.field} onChange={e => setEduForm(p => ({ ...p, field: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label className="text-xs">{t('profilePage.eduStartYear')}</Label><Input className="h-9 mt-1" type="number" value={eduForm.start_year} onChange={e => setEduForm(p => ({ ...p, start_year: e.target.value }))} /></div>
              <div><Label className="text-xs">{t('profilePage.eduEndYear')}</Label><Input className="h-9 mt-1" type="number" value={eduForm.end_year} onChange={e => setEduForm(p => ({ ...p, end_year: e.target.value }))} /></div>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setEduDialog(false)}>{t('profilePage.cancelBtn')}</Button><Button className="bg-[#1e3a8a] text-white" disabled={addEdu.isPending} onClick={() => { if (!eduForm.institution || !eduForm.degree) return toast.error(t('profilePage.eduRequired')); addEdu.mutate({ ...eduForm, start_year: eduForm.start_year ? +eduForm.start_year : null, end_year: eduForm.end_year ? +eduForm.end_year : null }, { onSuccess: () => { setEduDialog(false); setEduForm({ institution: "", degree: "", field: "", start_year: "", end_year: "" }); } }); }}>{addEdu.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t('profilePage.saveBtn')}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={expDialog} onOpenChange={setExpDialog}>
        <DialogContent className="rounded-2xl"><DialogHeader><DialogTitle>{t('profilePage.expDialogTitle')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">{t('profilePage.expOrg')}</Label><Input className="h-9 mt-1" value={expForm.organization} onChange={e => setExpForm(p => ({ ...p, organization: e.target.value }))} /></div>
            <div><Label className="text-xs">{t('profilePage.expPosition')}</Label><Input className="h-9 mt-1" value={expForm.position} onChange={e => setExpForm(p => ({ ...p, position: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label className="text-xs">{t('profilePage.expFrom')}</Label><Input className="h-9 mt-1" type="date" value={expForm.start_date} onChange={e => setExpForm(p => ({ ...p, start_date: e.target.value }))} /></div>
              <div><Label className="text-xs">{t('profilePage.expTo')}</Label><Input className="h-9 mt-1" type="date" value={expForm.end_date} onChange={e => setExpForm(p => ({ ...p, end_date: e.target.value }))} /></div>
            </div>
            <div><Label className="text-xs">{t('profilePage.expDescription')}</Label><Textarea className="mt-1" value={expForm.description} onChange={e => setExpForm(p => ({ ...p, description: e.target.value }))} rows={2} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setExpDialog(false)}>{t('profilePage.cancelBtn')}</Button><Button className="bg-[#1e3a8a] text-white" disabled={addExp.isPending} onClick={() => { if (!expForm.organization || !expForm.position) return toast.error(t('profilePage.expRequired')); addExp.mutate(expForm, { onSuccess: () => { setExpDialog(false); setExpForm({ organization: "", position: "", start_date: "", end_date: "", description: "" }); } }); }}>{addExp.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t('profilePage.saveBtn')}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={pubDialog} onOpenChange={setPubDialog}>
        <DialogContent className="rounded-2xl"><DialogHeader><DialogTitle>{t('profilePage.pubDialogTitle')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">{t('profilePage.pubTitle')}</Label><Input className="h-9 mt-1" value={pubForm.title} onChange={e => setPubForm(p => ({ ...p, title: e.target.value }))} /></div>
            <div><Label className="text-xs">{t('profilePage.pubJournal')}</Label><Input className="h-9 mt-1" value={pubForm.journal} onChange={e => setPubForm(p => ({ ...p, journal: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label className="text-xs">{t('profilePage.pubYear')}</Label><Input className="h-9 mt-1" type="number" value={pubForm.year} onChange={e => setPubForm(p => ({ ...p, year: e.target.value }))} /></div>
              <div><Label className="text-xs">DOI</Label><Input className="h-9 mt-1" value={pubForm.doi} onChange={e => setPubForm(p => ({ ...p, doi: e.target.value }))} /></div>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setPubDialog(false)}>{t('profilePage.cancelBtn')}</Button><Button className="bg-[#1e3a8a] text-white" onClick={() => { if (!pubForm.title) return; addPub.mutate({ ...pubForm, year: pubForm.year ? +pubForm.year : null }); setPubDialog(false); setPubForm({ title: "", journal: "", year: "", doi: "", url: "" }); }}>{t('profilePage.saveBtn')}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={awardsDialog} onOpenChange={setAwardsDialog}>
        <DialogContent className="rounded-2xl"><DialogHeader><DialogTitle>{t('profilePage.awardDialogTitle')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">{t('profilePage.awardTitle')}</Label><Input className="h-9 mt-1" value={awardForm.title} onChange={e => setAwardForm(p => ({ ...p, title: e.target.value }))} /></div>
            <div><Label className="text-xs">{t('profilePage.awardIssuer')}</Label><Input className="h-9 mt-1" value={awardForm.issuer} onChange={e => setAwardForm(p => ({ ...p, issuer: e.target.value }))} /></div>
            <div><Label className="text-xs">{t('profilePage.awardYear')}</Label><Input className="h-9 mt-1" type="number" value={awardForm.year} onChange={e => setAwardForm(p => ({ ...p, year: e.target.value }))} /></div>
            <div><Label className="text-xs">{t('profilePage.awardDesc')}</Label><Textarea className="mt-1" value={awardForm.description} onChange={e => setAwardForm(p => ({ ...p, description: e.target.value }))} rows={2} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setAwardsDialog(false)}>{t('profilePage.cancelBtn')}</Button><Button className="bg-[#1e3a8a] text-white" onClick={() => { if (!awardForm.title) return; addAward.mutate({ ...awardForm, year: awardForm.year ? +awardForm.year : null }); setAwardsDialog(false); setAwardForm({ title: "", issuer: "", year: "", description: "" }); }}>{t('profilePage.saveBtn')}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={skillDialog} onOpenChange={setSkillDialog}>
        <DialogContent className="rounded-2xl"><DialogHeader><DialogTitle>{t('profilePage.skillDialogTitle')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">{t('profilePage.skillName')}</Label><Input className="h-9 mt-1" value={skillForm.skill} onChange={e => setSkillForm(p => ({ ...p, skill: e.target.value }))} placeholder="Python, LaTeX…" /></div>
            <div><Label className="text-xs">{t('profilePage.skillLevel')}</Label>
              <Select value={skillForm.level} onValueChange={v => setSkillForm(p => ({ ...p, level: v }))}>
                <SelectTrigger className="h-9 mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="beginner">{t('profilePage.levelBeginner')}</SelectItem>
                  <SelectItem value="intermediate">{t('profilePage.levelIntermediate')}</SelectItem>
                  <SelectItem value="advanced">{t('profilePage.levelAdvanced')}</SelectItem>
                  <SelectItem value="expert">{t('profilePage.levelExpert')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setSkillDialog(false)}>{t('profilePage.cancelBtn')}</Button><Button className="bg-[#1e3a8a] text-white" onClick={() => { if (!skillForm.skill) return; addSkill.mutate(skillForm); setSkillDialog(false); setSkillForm({ skill: "", level: "intermediate" }); }}>{t('profilePage.saveBtn')}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={langDialog} onOpenChange={setLangDialog}>
        <DialogContent className="rounded-2xl"><DialogHeader><DialogTitle>{t('profilePage.langDialogTitle')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">{t('profilePage.langName')}</Label><Input className="h-9 mt-1" value={langForm.language} onChange={e => setLangForm(p => ({ ...p, language: e.target.value }))} placeholder={t('profilePage.langPlaceholder')} /></div>
            <div><Label className="text-xs">{t('profilePage.langLevel')}</Label>
              <Select value={langForm.proficiency} onValueChange={v => setLangForm(p => ({ ...p, proficiency: v }))}>
                <SelectTrigger className="h-9 mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>{["A1","A2","B1","B2","C1","C2","native"].map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setLangDialog(false)}>{t('profilePage.cancelBtn')}</Button><Button className="bg-[#1e3a8a] text-white" onClick={() => { if (!langForm.language) return; addLang.mutate(langForm); setLangDialog(false); setLangForm({ language: "", proficiency: "B2" }); }}>{t('profilePage.saveBtn')}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={linkDialog} onOpenChange={setLinkDialog}>
        <DialogContent className="rounded-2xl"><DialogHeader><DialogTitle>{t('profilePage.linkDialogTitle')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">{t('profilePage.linkPlatform')}</Label>
              <Select value={linkForm.platform} onValueChange={v => setLinkForm(p => ({ ...p, platform: v }))}>
                <SelectTrigger className="h-9 mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>{["linkedin","orcid","researchgate","github","google_scholar","other"].map(pl => <SelectItem key={pl} value={pl}>{pl}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label className="text-xs">{t('profilePage.linkUrl')}</Label><Input className="h-9 mt-1" value={linkForm.url} onChange={e => setLinkForm(p => ({ ...p, url: e.target.value }))} placeholder="https://…" /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setLinkDialog(false)}>{t('profilePage.cancelBtn')}</Button><Button className="bg-[#1e3a8a] text-white" onClick={() => { if (!linkForm.url) return; addLink.mutate(linkForm); setLinkDialog(false); setLinkForm({ platform: "linkedin", url: "" }); }}>{t('profilePage.saveBtn')}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
