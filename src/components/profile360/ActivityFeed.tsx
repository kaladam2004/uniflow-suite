import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Activity } from "lucide-react";
import { EmptyBlock, LoadingBlock, ErrorBlock } from "./primitives";

const ACTION_LABEL: Record<string, string> = { insert: "Эҷод", update: "Навсозӣ", delete: "Нест", select: "Дид", login: "Вуруд" };

/** Фаъолияти воқеии корбар аз audit_logs — на mock. Барои профили устод/донишҷӯ якхела. */
export function ActivityFeed({ actorId }: { actorId: string }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["profile360-activity", actorId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_logs").select("id, action, entity_type, created_at")
        .eq("actor_id", actorId).order("created_at", { ascending: false }).limit(20);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!actorId,
  });

  if (isLoading) return <LoadingBlock />;
  if (isError) return <ErrorBlock text="Фаъолият дастрас нест" />;
  if (!data || data.length === 0) return <EmptyBlock text="Ягон фаъолияти сабтшуда нест" />;

  return (
    <div className="space-y-1.5">
      {data.map(row => (
        <div key={row.id} className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl" style={{ background: "hsl(var(--muted)/0.5)" }}>
          <Activity className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
          <span className="text-[11.5px] font-semibold px-2 py-0.5 rounded-lg flex-shrink-0" style={{ background: "hsl(var(--primary)/0.1)", color: "hsl(var(--primary))" }}>
            {ACTION_LABEL[row.action] ?? row.action}
          </span>
          <span className="text-[12px] font-mono flex-1 truncate" style={{ color: "hsl(var(--foreground))" }}>{row.entity_type}</span>
          <span className="text-[11px] font-mono flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>
            {new Date(row.created_at).toLocaleString("tg-TJ", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>
      ))}
    </div>
  );
}
