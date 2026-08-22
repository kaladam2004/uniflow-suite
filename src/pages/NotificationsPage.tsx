import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Bell, BellOff, CheckCheck, Trash2, Megaphone, Pin, Clock, Receipt, GraduationCap, AlertTriangle, Info } from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { useTranslation } from "react-i18next";

interface NotifRow { id: string; title: string; body: string | null; type: string | null; status: string; created_at: string }
interface AnnRow { id: string; title: string; body: string; audience: string; is_pinned: boolean; created_at: string; expires_at: string | null; author: { first_name: string | null; last_name: string | null } | null }

const TYPE_META: Record<string, { icon: typeof Info; bg: string; color: string }> = {
  contract: { icon: Receipt, bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
  exam: { icon: GraduationCap, bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)" },
  grade: { icon: GraduationCap, bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  alert: { icon: AlertTriangle, bg: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" },
  info: { icon: Info, bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" },
};

const AUDIENCE_LABEL_KEY: Record<string, string> = {
  all: "notifications.audienceAll", students: "notifications.audienceStudents",
  teachers: "notifications.audienceTeachers", parents: "notifications.audienceParents",
  staff: "notifications.audienceStaff",
};

export default function NotificationsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { t } = useTranslation();

  const { data: notifications = [], isLoading: notifLoading } = useQuery({
    queryKey: ["notifications", user?.id],
    queryFn: async (): Promise<NotifRow[]> => {
      const { data } = await supabase.from("notifications").select("*").eq("user_id", user!.id).order("created_at", { ascending: false }).limit(100);
      return (data ?? []) as NotifRow[];
    },
    enabled: !!user,
  });

  const { data: announcements = [], isLoading: annLoading } = useQuery({
    queryKey: ["announcements"],
    queryFn: async (): Promise<AnnRow[]> => {
      const { data } = await supabase.from("announcements").select("*, author:profiles!announcements_author_id_fkey(first_name, last_name)").order("is_pinned", { ascending: false }).order("created_at", { ascending: false }).limit(100);
      return (data ?? []) as unknown as AnnRow[];
    },
  });

  const markRead = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("notifications").update({ status: "read", read_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const markAllRead = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("notifications").update({ status: "read", read_at: new Date().toISOString() }).eq("user_id", user!.id).eq("status", "unread");
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
      toast.success(t("notifications.allMarkedRead"));
    },
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("notifications").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const unread = notifications.filter((n) => n.status === "unread").length;
  const pinned = announcements.filter((a) => a.is_pinned);
  const regular = announcements.filter((a) => !a.is_pinned);

  return (
    <div className="space-y-5 w-full max-w-3xl">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
          <Bell className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />
        </div>
        <h1 className="text-[20px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{t("notifications.pageTitle")}</h1>
      </div>

      <Tabs defaultValue="notifications">
        <TabsList className="h-auto p-1.5 gap-1 rounded-xl w-full flex flex-nowrap justify-start overflow-x-auto [&::-webkit-scrollbar]:hidden"
          style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", scrollbarWidth: "none" }}>
          <TabsTrigger value="notifications" className="flex-shrink-0 flex items-center gap-2 px-4 py-2 rounded-lg text-[12.5px] font-semibold whitespace-nowrap data-[state=active]:shadow-sm">
            <Bell className="h-3.5 w-3.5" />{t("notifications.tab")}
            {unread > 0 && <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full text-white" style={{ background: "hsl(var(--destructive))" }}>{unread}</span>}
          </TabsTrigger>
          <TabsTrigger value="announcements" className="flex-shrink-0 flex items-center gap-2 px-4 py-2 rounded-lg text-[12.5px] font-semibold whitespace-nowrap data-[state=active]:shadow-sm">
            <Megaphone className="h-3.5 w-3.5" />{t("notifications.announcementsTab")}
            {announcements.length > 0 && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{announcements.length}</span>}
          </TabsTrigger>
        </TabsList>

        {/* ── NOTIFICATIONS TAB ── */}
        <TabsContent value="notifications" className="mt-5 space-y-3">
          {unread > 0 && (
            <div className="flex justify-end">
              <Button variant="outline" size="sm" className="h-8 px-3 gap-1.5 text-[12px] rounded-lg" onClick={() => markAllRead.mutate()} disabled={markAllRead.isPending}>
                <CheckCheck className="h-3.5 w-3.5" />{t("notifications.markAllReadBtn")}
              </Button>
            </div>
          )}
          {notifLoading ? (
            <p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{t("common.loading")}</p>
          ) : notifications.length === 0 ? (
            <div className="py-20 flex flex-col items-center gap-3">
              <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
                <BellOff className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
              </div>
              <p className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t("notifications.noNotifications")}</p>
              <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{t("notifications.noNotificationsDesc")}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {notifications.map((n) => {
                const meta = TYPE_META[n.type ?? "info"] ?? TYPE_META.info;
                const isUnread = n.status === "unread";
                return (
                  <div key={n.id} className="flex items-start gap-3 px-4 py-3.5 rounded-2xl transition-colors"
                    style={{ background: isUnread ? "hsl(258 83% 58% / 0.05)" : "hsl(var(--card))", border: `1px solid ${isUnread ? "hsl(258 83% 58% / 0.25)" : "hsl(var(--border))"}` }}>
                    <div className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: meta.bg }}>
                      <meta.icon className="h-4 w-4" style={{ color: meta.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        {isUnread && <span className="h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ background: "hsl(258 76% 50%)" }} />}
                        <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{n.title}</p>
                      </div>
                      {n.body && <p className="text-[12px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{n.body}</p>}
                      <p className="text-[10.5px] mt-1 flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                        <Clock className="h-3 w-3" />{formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {isUnread && (
                        <Button variant="ghost" size="icon" className="h-7 w-7 rounded-lg" onClick={() => markRead.mutate(n.id)} title={t("notifications.markRead")}>
                          <CheckCheck className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" className="h-7 w-7 rounded-lg hover:text-rose-600" onClick={() => remove.mutate(n.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* ── ANNOUNCEMENTS TAB ── */}
        <TabsContent value="announcements" className="mt-5 space-y-4">
          {annLoading ? (
            <p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{t("common.loading")}</p>
          ) : announcements.length === 0 ? (
            <div className="py-16 flex flex-col items-center gap-3">
              <div className="h-14 w-14 rounded-2xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
                <Megaphone className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
              </div>
              <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{t("notifications.noAnnouncements")}</p>
            </div>
          ) : (
            <>
              {pinned.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[10.5px] font-bold uppercase tracking-widest flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                    <Pin className="h-3 w-3" />{t("notifications.pinned")}
                  </p>
                  {pinned.map((a) => <AnnouncementCard key={a.id} a={a} t={t} />)}
                </div>
              )}
              {regular.length > 0 && (
                <div className="space-y-2">
                  {pinned.length > 0 && <p className="text-[10.5px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{t("notifications.announcementsSection")}</p>}
                  {regular.map((a) => <AnnouncementCard key={a.id} a={a} t={t} />)}
                </div>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function AnnouncementCard({ a, t }: { a: AnnRow; t: (key: string, opts?: Record<string, unknown>) => string }) {
  const expired = a.expires_at && new Date(a.expires_at) < new Date();
  return (
    <div className="px-4 py-3.5 rounded-2xl space-y-2" style={{
      background: a.is_pinned ? "hsl(38 92% 50% / 0.05)" : "hsl(var(--card))",
      border: `1px solid ${a.is_pinned ? "hsl(38 92% 50% / 0.25)" : "hsl(var(--border))"}`,
      opacity: expired ? 0.6 : 1,
    }}>
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          {a.is_pinned && <Pin className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(38 84% 38%)" }} />}
          <h3 className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{a.title}</h3>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }}>
            {AUDIENCE_LABEL_KEY[a.audience] ? t(AUDIENCE_LABEL_KEY[a.audience]) : a.audience}
          </span>
          {expired && <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" }}>{t("notifications.expired")}</span>}
        </div>
      </div>
      <p className="text-[12.5px] leading-relaxed whitespace-pre-wrap" style={{ color: "hsl(var(--muted-foreground))" }}>{a.body}</p>
      <div className="flex items-center justify-between text-[11px] pt-1" style={{ color: "hsl(var(--muted-foreground))" }}>
        <span>{a.author?.last_name} {a.author?.first_name} · {new Date(a.created_at).toLocaleDateString("tg-TJ")}</span>
        {a.expires_at && (
          <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{t("notifications.expiredUntil", { date: new Date(a.expires_at).toLocaleDateString("tg-TJ") })}</span>
        )}
      </div>
    </div>
  );
}
