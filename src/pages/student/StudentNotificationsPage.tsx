import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Bell, BellOff, CheckCheck, Trash2, Clock, Receipt, GraduationCap, AlertTriangle, Info } from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

interface NotifRow { id: string; title: string; body: string | null; type: string | null; status: string; created_at: string }

const TYPE_META: Record<string, { icon: typeof Info; accent: string }> = {
  contract: { icon: Receipt, accent: "nx-accent-indigo" },
  exam: { icon: GraduationCap, accent: "nx-accent-violet" },
  grade: { icon: GraduationCap, accent: "nx-accent-emerald" },
  alert: { icon: AlertTriangle, accent: "nx-accent-rose" },
  info: { icon: Info, accent: "nx-accent-cyan" },
};

export default function StudentNotificationsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ["snp-notifications", user?.id],
    enabled: !!user?.id,
    queryFn: async (): Promise<NotifRow[]> => {
      const { data } = await supabase.from("notifications").select("*").eq("user_id", user!.id).order("created_at", { ascending: false }).limit(100);
      return (data ?? []) as NotifRow[];
    },
  });

  const markRead = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("notifications").update({ status: "read", read_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["snp-notifications"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const markAllRead = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("notifications").update({ status: "read", read_at: new Date().toISOString() }).eq("user_id", user!.id).eq("status", "unread");
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["snp-notifications"] });
      toast.success("Ҳама ҳамчун хондашуда қайд шуданд");
    },
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("notifications").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["snp-notifications"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const unread = notifications.filter((n) => n.status === "unread").length;

  return (
    <div className="space-y-5 max-w-3xl">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap nx-fade-up">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl nx-accent-violet flex items-center justify-center">
            <Bell className="h-5 w-5" />
          </div>
          <div>
            <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Огоҳиномаҳо</p>
            {unread > 0 && <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{unread} нохонда</p>}
          </div>
        </div>
        {unread > 0 && (
          <Button variant="outline" size="sm" className="h-9 px-3 gap-1.5 text-[12px] rounded-xl" onClick={() => markAllRead.mutate()} disabled={markAllRead.isPending}>
            <CheckCheck className="h-3.5 w-3.5" />Ҳама хонда шуд
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="nx-card h-20 animate-pulse" style={{ background: "hsl(var(--nx-overlay) / 0.5)" }} />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className="nx-card p-14 flex flex-col items-center justify-center gap-3 nx-fade-up">
          <BellOff className="h-10 w-10 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
          <p className="text-sm font-semibold" style={{ color: "hsl(var(--nx-t2))" }}>Огоҳинома нест</p>
          <p className="text-[12px]" style={{ color: "hsl(var(--nx-t4))" }}>Ҳар гуна огоҳиномаи нав дар ин ҷо пайдо мешавад</p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifications.map((n, i) => {
            const meta = TYPE_META[n.type ?? "info"] ?? TYPE_META.info;
            const isUnread = n.status === "unread";
            return (
              <div
                key={n.id}
                className="nx-card flex items-start gap-3 px-4 py-3.5 nx-fade-up"
                style={{
                  animationDelay: `${i * 30}ms`,
                  ...(isUnread ? { background: "hsl(var(--nx-indigo) / 0.05)", borderColor: "hsl(var(--nx-indigo) / 0.25)" } : {}),
                }}
              >
                <div className={`h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0 ${meta.accent}`}>
                  <meta.icon className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    {isUnread && <span className="h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ background: "hsl(var(--nx-indigo))" }} />}
                    <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--nx-t1))" }}>{n.title}</p>
                  </div>
                  {n.body && <p className="text-[12px] mt-0.5" style={{ color: "hsl(var(--nx-t3))" }}>{n.body}</p>}
                  <p className="text-[10.5px] mt-1 flex items-center gap-1" style={{ color: "hsl(var(--nx-t4))" }}>
                    <Clock className="h-3 w-3" />{formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                  </p>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {isUnread && (
                    <Button variant="ghost" size="icon" className="h-7 w-7 rounded-lg" onClick={() => markRead.mutate(n.id)} title="Хонда шуд">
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
    </div>
  );
}
