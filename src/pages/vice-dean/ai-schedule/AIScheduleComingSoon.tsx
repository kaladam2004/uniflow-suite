import type { LucideIcon } from "lucide-react";
import { Construction } from "lucide-react";

interface AIScheduleComingSoonProps {
  icon: LucideIcon;
  title: string;
  titleRu: string;
  description: string;
  descriptionRu: string;
  isRu?: boolean;
  bullets?: { tg: string; ru: string }[];
}

/**
 * Shared Phase-1 placeholder for AI Schedule Center pages whose real
 * business logic ships in Phase 2. Keeps every stub visually consistent
 * with the rest of Smart UMS (hsl(var(--card)) token standard) instead of
 * a bare blank page.
 */
export function AIScheduleComingSoon({
  icon: Icon,
  title,
  titleRu,
  description,
  descriptionRu,
  isRu,
  bullets,
}: AIScheduleComingSoonProps) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
          {isRu ? titleRu : title}
        </h1>
        <p className="mt-1 text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
          {isRu ? descriptionRu : description}
        </p>
      </div>

      <div
        className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl p-10 text-center"
        style={{ background: "hsl(var(--card))", border: "2px dashed hsl(var(--border))" }}
      >
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl" style={{ background: "hsl(217 91% 60% / 0.12)" }}>
          <Icon className="h-7 w-7" style={{ color: "hsl(217 80% 48%)" }} />
        </div>
        <p className="mb-1.5 text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
          {isRu ? titleRu : title}
        </p>
        <p className="mb-5 max-w-md text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
          {isRu ? descriptionRu : description}
        </p>
        <span
          className="mb-5 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10.5px] font-black uppercase tracking-wider"
          style={{ background: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)" }}
        >
          <Construction className="h-3 w-3" />
          {isRu ? "Phase 2 — в разработке" : "Марҳилаи 2 — дар ҳоли таҳия"}
        </span>

        {bullets && bullets.length > 0 && (
          <div className="grid w-full max-w-lg grid-cols-1 gap-2 sm:grid-cols-2">
            {bullets.map((b, i) => (
              <div key={i} className="rounded-xl px-3 py-2.5 text-left text-[11.5px]" style={{ background: "hsl(var(--muted)/0.5)", color: "hsl(var(--foreground))" }}>
                {isRu ? b.ru : b.tg}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
