import { lazy as reactLazy, type ComponentType } from "react";

const RELOAD_KEY = "smart-ums-chunk-reloaded";

/**
 * React.lazy with resilience against stale build chunks.
 * After a new deploy, old chunk URLs 404 -> "Failed to fetch dynamically imported module".
 * We retry once, then force a one-time hard reload to pick up the new build.
 */
export function lazyRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
) {
  return reactLazy(async () => {
    try {
      const mod = await factory();
      sessionStorage.removeItem(RELOAD_KEY);
      return mod;
    } catch (error) {
      // one retry (transient network / cache miss)
      try {
        const mod = await factory();
        sessionStorage.removeItem(RELOAD_KEY);
        return mod;
      } catch (err) {
        if (sessionStorage.getItem(RELOAD_KEY) !== "1") {
          sessionStorage.setItem(RELOAD_KEY, "1");
          window.location.reload();
          // never resolves; page is reloading
          return await new Promise<{ default: T }>(() => {});
        }
        throw err;
      }
    }
  });
}
