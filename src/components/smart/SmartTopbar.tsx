import { Bell, Calendar as CalendarIcon, Clock, Globe, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";

export function SmartTopbar() {
  const { user, profile } = useAuth();
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const dateStr = now.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const timeStr = now.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const displayName =
    [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") ||
    user?.email ||
    "—";

  return (
    <header className="smart-topbar">
      {/* Search */}
      <div className="relative flex-1">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[hsl(var(--sm-text-subtle))]"
          strokeWidth={2}
        />
        <input
          className="smart-topbar-search w-full"
          placeholder="Ҷустуҷӯ..."
        />
      </div>

      {/* Date / time */}
      <div className="hidden items-center gap-1 text-[12.5px] text-[hsl(var(--sm-text-muted))] lg:flex">
        <CalendarIcon className="h-3.5 w-3.5" strokeWidth={2} />
        <span>{dateStr}</span>
      </div>
      <div className="hidden items-center gap-1 text-[12.5px] text-[hsl(var(--sm-text-muted))] lg:flex">
        <Clock className="h-3.5 w-3.5" strokeWidth={2} />
        <span className="font-mono tabular-nums">{timeStr}</span>
      </div>

      {/* Notification */}
      <button className="relative grid h-9 w-9 place-items-center rounded-md text-[hsl(var(--sm-text-muted))] hover:bg-[hsl(var(--sm-surface-2))]">
        <Bell className="h-4 w-4" strokeWidth={2} />
        <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[hsl(var(--sm-danger))]" />
      </button>

      {/* Language */}
      <button className="grid h-9 w-9 place-items-center rounded-md text-[hsl(var(--sm-text-muted))] hover:bg-[hsl(var(--sm-surface-2))]">
        <Globe className="h-4 w-4" strokeWidth={2} />
      </button>

      {/* User chip */}
      <div className="hidden items-center gap-2 rounded-md px-2 py-1 hover:bg-[hsl(var(--sm-surface-2))] sm:flex">
        <div className="grid h-7 w-7 place-items-center rounded-full bg-[hsl(var(--sm-blue-soft))] text-[11px] font-semibold text-[hsl(var(--sm-blue))]">
          {displayName
            .split(" ")
            .map((p) => p[0])
            .join("")
            .slice(0, 2)
            .toUpperCase()}
        </div>
        <div className="min-w-0 leading-tight">
          <div className="truncate text-[12px] font-medium text-[hsl(var(--sm-text))]">
            {displayName}
          </div>
          <div className="truncate text-[10.5px] text-[hsl(var(--sm-text-muted))]">
            {user?.email}
          </div>
        </div>
      </div>
    </header>
  );
}
