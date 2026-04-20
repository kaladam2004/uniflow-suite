import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Bell, BellOff, CheckCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

const TYPE_COLORS: Record<string, string> = {
  contract: "bg-blue-100 text-blue-800",
  exam: "bg-purple-100 text-purple-800",
  grade: "bg-green-100 text-green-800",
  alert: "bg-red-100 text-red-800",
  info: "bg-gray-100 text-gray-700",
};

export default function NotificationsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: notifications = [], isLoading } = useQuery({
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

  const markRead = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("notifications")
        .update({ status: "read", read_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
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
      toast.success("Ҳамаи огоҳиномаҳо хонда шуд");
    },
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("notifications").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const unread = notifications.filter((n: any) => n.status === "unread").length;

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Bell className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">Огоҳиномаҳо</h1>
          {unread > 0 && <Badge className="bg-red-500 text-white">{unread} нав</Badge>}
        </div>
        {unread > 0 && (
          <Button variant="outline" size="sm" onClick={() => markAllRead.mutate()} disabled={markAllRead.isPending}>
            <CheckCheck className="h-4 w-4 mr-1" />Ҳамаро хонда шуд
          </Button>
        )}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Боркунӣ…</p>
      ) : notifications.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <BellOff className="h-12 w-12 mx-auto mb-3 opacity-25" />
          <p className="font-medium">Огоҳинома нест</p>
          <p className="text-sm mt-1">Огоҳиномаҳои шумо дар ин ҷо пайдо мешаванд</p>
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
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => markRead.mutate(n.id)}
                        title="Хонда шуд"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-red-600"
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
    </div>
  );
}
