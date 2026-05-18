import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Megaphone, Plus, Pin, Clock, Trash2, Pencil,
  Users, UserCheck, GraduationCap, Users2,
  Globe, LayoutGrid, Calendar, ShieldCheck,
  Search, ArrowUpRight, Loader2, Zap, Star, Info, Filter
} from "lucide-react";
import { toast } from "sonner";
import { SmartBadge, useConfirm } from "@/components/smart";
import { cn, initials } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useTranslation } from "react-i18next";

const AUDIENCE_ICONS: Record<string, any> = {
  all: Globe,
  students: GraduationCap,
  teachers: Users2,
  parents: Users,
  staff: UserCheck,
};

const AUDIENCE_COLORS: Record<string, string> = {
  all: "blue",
  students: "emerald",
  teachers: "violet",
  parents: "amber",
  staff: "slate",
};

const EMPTY_FORM = { title: "", body: "", audience: "all", is_pinned: false, expires_at: "" };

export default function AnnouncementsPage() {
  const { user, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const { t } = useTranslation();
  const { confirm, dialog: confirmDialog } = useConfirm();

  const AUDIENCE_LABELS: Record<string, string> = {
    all: t('announcements.audienceAll'),
    students: t('announcements.audienceStudents'),
    teachers: t('announcements.audienceTeachers'),
    parents: t('announcements.audienceParents'),
    staff: t('announcements.audienceStaff'),
  };

  const canCreate = hasAnyRole(["super_admin", "rector", "dean", "vice_dean", "head_of_department", "registrar"]);

  const [search, setSearch] = useState("");
  const [filterAudience, setFilterAudience] = useState("all_audiences");
  const [filterStatus, setFilterStatus] = useState("all_status");
  const [dialogOpen, setDialogOpen] = useState(false);

  const [editTarget, setEditTarget] = useState<any>(null);
  const [viewTarget, setViewTarget] = useState<any>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });

  const { data: announcements = [], isLoading } = useQuery({
    queryKey: ["announcements-premium"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("announcements")
        .select("*, author:profiles!announcements_author_id_fkey(first_name, last_name, avatar_url)")
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false });

      if (!error && data) return data;

      const { data: fallbackData } = await supabase
        .from("announcements")
        .select("*")
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false });

      return fallbackData ?? [];
    },
  });

  const filteredAnnouncements = announcements.filter((a: any) => {
    const matchesSearch = a.title.toLowerCase().includes(search.toLowerCase()) || a.body.toLowerCase().includes(search.toLowerCase());
    const matchesAudience = filterAudience === "all_audiences" || a.audience === filterAudience;

    let matchesStatus = true;
    if (filterStatus === "pinned") matchesStatus = a.is_pinned;
    if (filterStatus === "active") matchesStatus = !a.expires_at || new Date(a.expires_at) >= new Date();
    if (filterStatus === "expired") matchesStatus = a.expires_at && new Date(a.expires_at) < new Date();

    return matchesSearch && matchesAudience && matchesStatus;
  });

  const openCreate = () => { setEditTarget(null); setForm({ ...EMPTY_FORM }); setDialogOpen(true); };
  const openEdit = (a: any) => {
    setEditTarget(a);
    setForm({ title: a.title, body: a.body, audience: a.audience, is_pinned: a.is_pinned, expires_at: a.expires_at?.slice(0, 10) ?? "" });
    setDialogOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!form.title.trim() || !form.body.trim()) throw new Error(t('announcements.requiredFields'));

      const payload = {
        title: form.title,
        body: form.body,
        audience: form.audience as any,
        is_pinned: form.is_pinned,
        expires_at: form.expires_at || null,
        is_published: true,
      };

      if (editTarget) {
        const { error } = await supabase.from("announcements").update(payload).eq("id", editTarget.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("announcements").insert({ ...payload, author_id: user!.id } as any);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["announcements-premium"] });
      setDialogOpen(false);
      toast.success(editTarget ? t('announcements.updated') : t('announcements.published'));
    },
    onError: (e: any) => toast.error(e.message),
  });

  const removeMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("announcements").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["announcements-premium"] });
      toast.success(t('announcements.deleted'));
    },
    onError: () => toast.error(t('announcements.deleteError')),
  });

  const handleDelete = async (id: string) => {
    if (await confirm({ title: t('announcements.confirmDelete'), description: t('announcements.confirmDeleteDesc'), destructive: true })) {
      removeMutation.mutate(id);
    }
  };

  return (
    <div className="premium-page animate-in fade-in duration-500">
      {confirmDialog}
      <div className="max-w-[1440px] mx-auto space-y-8 px-6">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
             <div className="w-12 h-12 rounded-2xl bg-amber-500/10 flex items-center justify-center text-amber-600 shadow-sm border border-amber-500/10"><Megaphone className="h-6 w-6" /></div>
             <div>
                <h1 className="text-2xl font-black tracking-tight text-slate-900 leading-none">{t('announcements.title')}</h1>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1.5 flex items-center gap-2">
                   <ShieldCheck className="h-3 w-3" /> {t('announcements.subtitle')}
                </p>
             </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/40 backdrop-blur-xl p-1.5 rounded-2xl border border-white shadow-sm">
            <div className="relative group hidden sm:block">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <Input
                placeholder={t('announcements.searchPlaceholder')}
                className="h-10 pl-10 w-[160px] rounded-xl bg-white border-none shadow-none font-bold text-xs"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="flex items-center gap-2 bg-white rounded-xl p-1 shadow-sm">
              <Select value={filterAudience} onValueChange={setFilterAudience}>
                <SelectTrigger className="h-8 border-none bg-transparent font-bold text-[10px] w-[130px] shadow-none focus:ring-0">
                  <SelectValue placeholder={t('announcements.filterAudiencePlaceholder')} />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-100 font-bold text-xs">
                  <SelectItem value="all_audiences">{t('announcements.filterAllAudiences')}</SelectItem>
                  {Object.entries(AUDIENCE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>

              <div className="w-px h-4 bg-slate-100" />

              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="h-8 border-none bg-transparent font-bold text-[10px] w-[130px] shadow-none focus:ring-0">
                  <SelectValue placeholder={t('common.status')} />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-100 font-bold text-xs">
                  <SelectItem value="all_status">{t('announcements.filterAllStatus')}</SelectItem>
                  <SelectItem value="active">{t('announcements.filterActive')}</SelectItem>
                  <SelectItem value="pinned">{t('announcements.filterPinned')}</SelectItem>
                  <SelectItem value="expired">{t('announcements.filterExpired')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {canCreate && (
              <Button onClick={openCreate} className="h-10 px-6 rounded-xl premium-shadow gap-2 font-black text-[10px] uppercase tracking-widest bg-slate-900 text-white ml-2">
                <Plus className="h-4 w-4" /> {t('announcements.new')}
              </Button>
            )}
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-4 gap-4">
           {[
             { label: t('announcements.statTotal'), value: announcements.length, icon: Megaphone, tone: "blue" },
             { label: t('announcements.statPinned'), value: announcements.filter((a: any) => a.is_pinned).length, icon: Pin, tone: "amber" },
             { label: t('announcements.statForAll'), value: announcements.filter((a: any) => a.audience === 'all').length, icon: Globe, tone: "emerald" },
             { label: t('announcements.statForStudents'), value: announcements.filter((a: any) => a.audience === 'students').length, icon: GraduationCap, tone: "violet" },
           ].map((s, i) => (
             <div key={i} className="p-5 rounded-[2rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 flex items-center gap-5 group cursor-default">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg",
                  s.tone === "blue" ? "bg-blue-500 shadow-blue-500/20" :
                  s.tone === "amber" ? "bg-amber-500 shadow-amber-500/20" :
                  s.tone === "emerald" ? "bg-emerald-500 shadow-emerald-500/20" : "bg-violet-500 shadow-violet-500/20")}>
                   <s.icon className="h-5 w-5" />
                </div>
                <div>
                   <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{s.label}</p>
                   <p className="text-xl font-black text-slate-800 leading-none mt-1">{s.value}</p>
                </div>
             </div>
           ))}
        </div>

        {/* Announcements Content */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-48 rounded-[2.2rem]" />)}
          </div>
        ) : filteredAnnouncements.length === 0 ? (
          <div className="bg-white/50 backdrop-blur-xl rounded-[3rem] border border-dashed border-slate-200 py-32 text-center">
             <Megaphone className="h-16 w-16 mx-auto mb-4 text-slate-200" />
             <p className="text-slate-400 font-black uppercase tracking-widest text-xs">{t('announcements.notFound')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredAnnouncements.map((a: any) => (
              <AnnouncementCard
                key={a.id}
                a={a}
                canManage={canCreate}
                audienceLabels={AUDIENCE_LABELS}
                t={t}
                onEdit={() => openEdit(a)}
                onDelete={() => handleDelete(a.id)}
                onView={() => setViewTarget(a)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-xl p-0 overflow-hidden rounded-[2.5rem] border-none shadow-2xl">
          <div className="p-10 bg-slate-900 border-b border-white/10 flex flex-col items-center text-center gap-4 text-white">
            <div className="w-16 h-16 rounded-[24px] bg-amber-500 text-white flex items-center justify-center shadow-2xl shadow-amber-500/40 transform rotate-3"><Megaphone className="h-8 w-8" /></div>
            <div>
              <DialogTitle className="text-lg font-black">{editTarget ? t('announcements.editTitle') : t('announcements.createTitle')}</DialogTitle>
              <p className="text-[9px] font-black text-white/40 uppercase tracking-[0.2em] mt-1.5">{t('announcements.systemLabel')}</p>
            </div>
          </div>
          <div className="p-8 space-y-6 bg-white">
            <div className="space-y-2.5">
               <Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><Zap className="h-3 w-3" /> {t('announcements.titleLabel')} *</Label>
               <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs" placeholder={t('announcements.titlePlaceholder')} />
            </div>
            <div className="space-y-2.5">
               <Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><Star className="h-3 w-3" /> {t('announcements.bodyLabel')} *</Label>
               <Textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className="rounded-xl bg-slate-50 border-none font-medium text-[12px] h-32 resize-none p-4" placeholder={t('announcements.bodyPlaceholder')} />
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-2.5">
                 <Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><Users className="h-3 w-3" /> {t('announcements.audienceLabel')}</Label>
                 <Select value={form.audience} onValueChange={(v) => setForm({ ...form, audience: v })}>
                   <SelectTrigger className="h-12 rounded-xl bg-slate-50 border-none font-black text-[10px]">
                     <SelectValue />
                   </SelectTrigger>
                   <SelectContent className="rounded-xl border-slate-100 font-bold">
                     {Object.entries(AUDIENCE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                   </SelectContent>
                 </Select>
              </div>
              <div className="space-y-2.5">
                 <Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><Calendar className="h-3 w-3" /> {t('announcements.expiresLabel')}</Label>
                 <Input type="date" value={form.expires_at} onChange={(e) => setForm({ ...form, expires_at: e.target.value })} className="h-12 rounded-xl bg-slate-50 border-none font-black text-[10px]" />
              </div>
            </div>

            <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100">
               <div className="flex-1">
                  <p className="text-[11px] font-black text-slate-800">{t('announcements.pinLabel')}</p>
                  <p className="text-[9px] font-medium text-slate-400">{t('announcements.pinDesc')}</p>
               </div>
               <button
                  onClick={() => setForm({ ...form, is_pinned: !form.is_pinned })}
                  className={cn("w-12 h-6 rounded-full transition-all flex items-center p-1", form.is_pinned ? "bg-amber-500" : "bg-slate-300")}
               >
                  <div className={cn("w-4 h-4 bg-white rounded-full shadow-sm transition-all", form.is_pinned ? "translate-x-6" : "translate-x-0")} />
               </button>
            </div>
          </div>
          <DialogFooter className="p-8 bg-slate-50 border-t border-slate-100 gap-3">
            <Button variant="ghost" onClick={() => setDialogOpen(false)} className="h-12 px-7 rounded-xl font-black text-[9px] uppercase tracking-widest text-slate-400">{t('announcements.cancelBtn')}</Button>
            <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending} className="h-12 px-10 rounded-xl premium-shadow font-black text-[9px] uppercase tracking-widest bg-slate-900 text-white flex-1">
              {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : (editTarget ? t('announcements.saveChanges') : t('announcements.publish'))}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Dialog */}
      <Dialog open={!!viewTarget} onOpenChange={(open) => !open && setViewTarget(null)}>
        <DialogContent className="max-w-2xl p-0 overflow-hidden rounded-[2.5rem] border-none shadow-2xl">
          {viewTarget && (
            <>
              <div className="p-8 bg-slate-900 border-b border-white/10 text-white">
                <div className="flex items-center gap-4 mb-4">
                  <SmartBadge variant={(AUDIENCE_COLORS[viewTarget.audience] || "slate") as any} className="text-[10px] font-black tracking-widest px-3 py-1 uppercase border-none">
                    {AUDIENCE_LABELS[viewTarget.audience]}
                  </SmartBadge>
                  <span className="text-[10px] font-black text-white/50 flex items-center gap-1.5 uppercase">
                    <Clock className="h-3 w-3" /> {new Date(viewTarget.created_at).toLocaleDateString()}
                  </span>
                </div>
                <h2 className="text-2xl font-black">{viewTarget.title}</h2>
              </div>
              <div className="p-8 bg-white max-h-[60vh] overflow-y-auto">
                <div className="whitespace-pre-wrap text-sm font-medium text-slate-700 leading-relaxed">
                  {viewTarget.body}
                </div>
              </div>
              <div className="p-6 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Avatar className="h-10 w-10 rounded-xl border-2 border-white shadow-sm ring-1 ring-slate-100">
                    <AvatarFallback className="bg-slate-50 text-slate-400 font-black text-[10px] uppercase">
                       {initials(viewTarget.author?.last_name, viewTarget.author?.first_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-[10px] font-black text-slate-900 leading-none">{viewTarget.author?.last_name} {viewTarget.author?.first_name}</p>
                    <p className="text-[8px] font-bold text-slate-400 uppercase tracking-tight mt-1">{t('announcements.author')}</p>
                  </div>
                </div>
                <Button variant="ghost" onClick={() => setViewTarget(null)} className="h-10 px-6 rounded-xl font-black text-[10px] uppercase tracking-widest text-slate-500">
                  {t('common.close')}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AnnouncementCard({ a, canManage, audienceLabels, t, onEdit, onDelete, onView }: {
  a: any;
  canManage: boolean;
  audienceLabels: Record<string, string>;
  t: (key: string, opts?: any) => string;
  onEdit: () => void;
  onDelete: () => void;
  onView: () => void;
}) {
  const isExpired = a.expires_at && new Date(a.expires_at) < new Date();
  const AudienceIcon = AUDIENCE_ICONS[a.audience] || Globe;
  const tone = AUDIENCE_COLORS[a.audience] || "slate";
  const authorInitials = initials(a.author?.last_name, a.author?.first_name);

  return (
    <div
      onClick={onView}
      className={cn(
      "group relative flex flex-col rounded-[2.5rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 transition-all duration-500 hover:shadow-2xl hover:shadow-primary/5 hover:border-primary/20 cursor-pointer",
      a.is_pinned && "border-amber-200 bg-amber-50/10",
      isExpired && "opacity-60 grayscale-[0.5]"
    )}>

      {/* Pinned Accent */}
      {a.is_pinned && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-amber-500 text-white text-[8px] font-black uppercase tracking-[0.2em] shadow-lg flex items-center gap-2">
          <Pin className="h-3 w-3" /> {t('announcements.pinned')}
        </div>
      )}

      <div className="p-8 flex-1">
         <div className="flex items-center justify-between mb-6">
            <SmartBadge variant={tone as any} className="text-[8px] font-black tracking-widest px-3 py-1 uppercase gap-1.5 border-none">
               <AudienceIcon className="h-3 w-3" /> {audienceLabels[a.audience]}
            </SmartBadge>
            <span className="text-[10px] font-black text-slate-300 flex items-center gap-1.5 uppercase">
               <Clock className="h-3 w-3" /> {new Date(a.created_at).toLocaleDateString()}
            </span>
         </div>

         <h3 className="text-base font-black text-slate-900 leading-tight mb-4 group-hover:text-primary transition-colors">{a.title}</h3>
         <p className="text-[12px] font-medium text-slate-500 leading-relaxed line-clamp-4 mb-6">{a.body}</p>

         <div className="flex items-center justify-between pt-6 border-t border-slate-50">
            <div className="flex items-center gap-3">
               <Avatar className="h-10 w-10 rounded-xl border-2 border-white shadow-sm ring-1 ring-slate-100">
                  <AvatarFallback className="bg-slate-50 text-slate-400 font-black text-[10px] uppercase">
                     {authorInitials}
                  </AvatarFallback>
               </Avatar>
               <div>
                  <p className="text-[10px] font-black text-slate-900 leading-none">{a.author?.last_name} {a.author?.first_name}</p>
                  <p className="text-[8px] font-bold text-slate-400 uppercase tracking-tight mt-1">{t('announcements.administration')}</p>
               </div>
            </div>

            {canManage && (
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                 <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); onEdit(); }} className="h-8 w-8 rounded-lg text-blue-500 hover:bg-blue-50 z-10 relative"><Pencil className="h-3.5 w-3.5" /></Button>
                 <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); onDelete(); }} className="h-8 w-8 rounded-lg text-rose-500 hover:bg-rose-50 z-10 relative"><Trash2 className="h-3.5 w-3.5" /></Button>
              </div>
            )}
         </div>
      </div>
    </div>
  );
}
