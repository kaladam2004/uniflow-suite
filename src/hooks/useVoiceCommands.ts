import { useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { getNavForRole } from "@/lib/voice/navRegistry";
import { matchRoute, extractFilters } from "@/lib/voice/commandMatcher";

interface UseVoiceCommandsOptions {
  /** Called when the user only said the wake word with no command. */
  onEmptyCommand?: () => void;
}

/**
 * Turns a spoken command ("Hey UMS, саҳифаи корбаронро кушо ва омӯзгоронро филтр кун")
 * into a real navigation inside the app.
 *
 * Resolution order:
 *  1. Offline matcher against the signed-in role's own menu (instant, free, works
 *     in Tajik / Russian / English).
 *  2. `voice-command` edge function, which asks the internal AI to pick one of the
 *     SAME allowed routes when the offline matcher is unsure.
 *
 * A command can never navigate to a page that is not in the role's menu.
 */
export function useVoiceCommands({ onEmptyCommand }: UseVoiceCommandsOptions = {}) {
  const navigate = useNavigate();
  const { activeRole, primaryRole } = useAuth();
  const busyRef = useRef(false);

  const role = activeRole ?? primaryRole ?? "student";

  const run = useCallback(
    async (command: string) => {
      const text = command.trim();
      const items = getNavForRole(role);

      if (!text) {
        onEmptyCommand?.();
        return;
      }
      if (busyRef.current) return;
      busyRef.current = true;

      const go = (to: string, params: Record<string, string>, label: string) => {
        const qs = new URLSearchParams(params).toString();
        navigate(qs ? `${to}?${qs}` : to);
        toast.success(label, { description: Object.keys(params).length ? `Филтр: ${qs}` : undefined });
      };

      try {
        const filters = extractFilters(text);
        const local = matchRoute(text, items);
        if (local) {
          go(local.item.to, filters, local.item.label);
          return;
        }

        const { data, error } = await supabase.functions.invoke("voice-command", {
          body: {
            command: text,
            routes: items.map((i) => ({ to: i.to, label: i.label, labelRu: i.labelRu ?? "" })),
          },
        });
        if (error) throw error;

        const to = (data as { route?: string } | null)?.route;
        const target = items.find((i) => i.to === to);
        if (!target) {
          toast.info("Фармон фаҳмида нашуд", { description: text });
          return;
        }
        const aiFilters = { ...filters, ...((data as { filters?: Record<string, string> })?.filters ?? {}) };
        go(target.to, aiFilters, target.label);
      } catch (e) {
        console.warn("voice command failed:", e);
        toast.error("Фармони овозӣ иҷро нашуд");
      } finally {
        busyRef.current = false;
      }
    },
    [navigate, onEmptyCommand, role],
  );

  return { runVoiceCommand: run };
}
