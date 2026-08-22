import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Bell, BellOff, CheckCheck, Trash2, Megaphone, Pin, Clock } from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { useTranslation } from "react-i18next";

const TYPE_COLORS: Record<string, string> = {
  contract: "bg-blue-100 text-blue-800",
  exam: "bg-purple-100 text-purple-800",
  grade: "bg-green-100 text-green-800",
  alert: "bg-red-100 text-red-800",
  info: "bg-gray-100 text-gray-700",
};

const AUDIENCE_COLORS: Record<string, string> = {
  all: "bg-blue-100 text-blue-800", students: "bg-green-100 text-green-800",
  teachers: "bg-purple-100 text-purple-800", parents: "bg-orange-100 text-orange-800",
  staff: "bg-gray-100 text-gray-800",
};

export default function NotificationsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { t } = useTranslation();

  const AUDIENCE_LABELS: Record<string, string> = {
    all: t('notifications.audienceAll'),
    students: t('notifications.audienceStudents'),
    teachers: t('notifications.audienceTeachers'),
    parents: t('notifications.audienceParents'),
    staff: t('notifications.audienceStaff'),
  };

  const { data: notifications = [], isLoading: notifLoading } = useQuery({
    queryKey: ["notifications", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(100);
      return data ?? [];
    },
    enabled: !!user,
  });

  const { data: announcements = [], isLoading: annLoading } = useQuery({
    queryKey: ["announcements"],
    queryFn: async () => {
      const { data } = await supabase
        .from("announcements")
        .select("*, author:profiles!announcements_author_id_fkey(first_name, last_name)")
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(100);
      return data ?? [];
    },
  });

  const markRead = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("notifications")
        .update({ status: "read", read_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const markAllRead = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("notifications")
        .update({ status: "read", read_at: new Date().toISOString() })
        .eq("user_id", user!.id)
        .eq("status", "unread");
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
      toast.success(t('notifications.allMarkedRead'));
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

  const unread = notifications.filter((n: any) => n.status === "unread").length;
  const pinned = announcements.filter((a: any) => a.is_pinned);
  const regular = announcements.filter((a: any) => !a.is_pinned);

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <div className="flex items-center gap-3">
        <Bell className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">{t('notifications.pageTitle')}</h1>
      </div>

      <Tabs defaultValue="notifications">
        <TabsList className="w-full justify-start">
          <TabsTrigger value="notifications" className="gap-2">
            <Bell className="h-4 w-4" />
            {t('notifications.tab')}
            {unread > 0 && <Badge className="bg-red-500 text-white h-5 min-w-5 px-1 text-xs">{unread}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="announcements" className="gap-2">
            <Megaphone className="h-4 w-4" />
            {t('notifications.announcementsTab')}
            {announcements.length > 0 && <Badge variant="secondary" className="h-5 min-w-5 px-1 text-xs">{announcements.length}</Badge>}
          </TabsTrigger>
        </TabsList>

        {/* ── NOTIFICATIONS TAB ── */}
        <TabsContent value="notifications" className="mt-4">
          <div className="flex justify-end mb-3">
            {unread > 0 && (
              <Button variant="outline" size="sm" onClick={() => markAllRead.mutate()} disabled={markAllRead.isPending}>
                <CheckCheck className="h-4 w-4 mr-1" />{t('notifications.markAllReadBtn')}
              </Button>
            )}
          </div>
          {notifLoading ? (
            <p className="text-sm text-muted-foreground">{t('common.loading')}</p>
          ) : notifications.length === 0 ? (
            <div className="text-center py-20 text-muted-foreground">
              <BellOff className="h-12 w-12 mx-auto mb-3 opacity-25" />
              <p className="font-medium">{t('notifications.noNotifications')}</p>
              <p className="text-sm mt-1">{t('notifications.noNotificationsDesc')}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {(notifications as any[]).map(n => (
                <Card
                  key={n.id}
                  className={`transition-colors ${n.status === "unread" ? "border-primary/30 bg-primary/5" : ""}`}
                >
                  <CardContent className="pt-4 pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          {n.status === "unread" && (
                            <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                          )}
                          <p className="font-medium text-sm truncate">{n.title}</p>
                          {n.type && (
                            <span className={`text-xs px-1.5 py-0.5 rounded shrink-0 ${TYPE_COLORS[n.type] ?? TYPE_COLORS.info}`}>
                              {n.type}
                            </span>
                          )}
                        </div>
                        {n.body && <p className="text-sm text-muted-foreground">{n.body}</p>}
                        <p className="text-xs text-muted-foreground mt-1">
                          {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {n.status === "unread" && (
                          <Button
                            variant="ghost" size="icon" className="h-7 w-7"
                            onClick={() => markRead.mutate(n.id)} title={t('notifications.markRead')}
                          >
                            <CheckCheck className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        <Button
                          variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-red-600"
                          onClick={() => remove.mutate(n.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ── ANNOUNCEMENTS TAB ── */}
        <TabsContent value="announcements" className="mt-4">
          {annLoading ? (
            <p className="text-muted-foreground text-sm">{t('common.loading')}</p>
          ) : (
            <div className="space-y-4">
              {pinned.length > 0 && (
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-1">
                    <Pin className="h-3 w-3" />{t('notifications.pinned')}
                  </p>
                  {pinned.map((a: any) => (
                    <AnnouncementCard key={a.id} a={a} audienceLabels={AUDIENCE_LABELS} t={t} />
                  ))}
                </div>
              )}
              {regular.length > 0 && (
                <div className="space-y-3">
                  {pinned.length > 0 && <p className="text-xs font-semibold text-muted-foreground uppercase">{t('notifications.announcementsSection')}</p>}
                  {regular.map((a: any) => (
                    <AnnouncementCard key={a.id} a={a} audienceLabels={AUDIENCE_LABELS} t={t} />
                  ))}
                </div>
              )}
              {announcements.length === 0 && (
                <div className="text-center py-16 text-muted-foreground">
                  <Megaphone className="h-10 w-10 mx-auto mb-3 opacity-30" />
                  <p>{t('notifications.noAnnouncements')}</p>
                </div>
              )}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function AnnouncementCard({ a, audienceLabels, t }: { a: any; audienceLabels: Record<string, string>; t: (key: string, opts?: any) => string }) {
  const expired = a.expires_at && new Date(a.expires_at) < new Date();
  return (
    <Card className={`${a.is_pinned ? "border-primary/30 bg-primary/5" : ""} ${expired ? "opacity-60" : ""}`}>
      <CardContent className="pt-4 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            {a.is_pinned && <Pin className="h-3.5 w-3.5 text-primary shrink-0" />}
            <h3 className="font-semibold text-sm">{a.title}</h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${AUDIENCE_COLORS[a.audience] ?? ""}`}>
              {audienceLabels[a.audience] ?? a.audience}
            </span>
            {expired && <Badge variant="destructive" className="text-xs">{t('notifications.expired')}</Badge>}
          </div>
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{a.body}</p>
        <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
          <span>{a.author?.last_name} {a.author?.first_name} • {new Date(a.created_at).toLocaleDateString("tg-TJ")}</span>
          {a.expires_at && (
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {t('notifications.expiredUntil', { date: new Date(a.expires_at).toLocaleDateString("tg-TJ") })}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
