import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Reads system_settings.maintenance_mode. Fails OPEN on any error (missing
 *  row, RLS denial, network issue) — a bug here must never lock everyone
 *  out of the app. Only ProtectedRoute consumes this, and only to block
 *  non-super_admin users while maintenance_mode is genuinely on. */
export function useMaintenanceMode() {
  const { data, isLoading } = useQuery({
    queryKey: ["maintenance-mode"],
    queryFn: async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data, error } = await (supabase as any)
          .from("system_settings")
          .select("value")
          .eq("key", "maintenance_mode")
          .maybeSingle();
        if (error) return false;
        const v = data?.value;
        return v === true || v?.enabled === true;
      } catch {
        return false;
      }
    },
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    retry: false,
  });
  return { enabled: data ?? false, isLoading };
}
