import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface QuickInsight { text: string; tone: "good" | "warning" | "critical" | "neutral" }
const TONE_DOT: Record<QuickInsight["tone"], string> = {
  good: "#34d399", warning: "#fbbf24", critical: "#f87171", neutral: "#a5b4fc",
};

/** Хулосаи AI (даъвати воқеии ai-assistant аз рӯи маълумоти воқеӣ) + Quick
 *  Insights-и детерминистӣ (ҳамеша дастрас, бе таъхир). Компоненти муштарак
 *  барои профили устод ва донишҷӯ. */
export function AIInsightCard({ prompt, insights, gradientFrom, gradientTo }: {
  prompt: string | null; insights: QuickInsight[]; gradientFrom: string; gradientTo: string;
}) {
  const [narrative, setNarrative] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!prompt || narrative || loading) return;
    setLoading(true);
    const timeout = new Promise<null>(resolve => setTimeout(() => resolve(null), 9000));
    Promise.race([
      supabase.functions.invoke("ai-assistant", { body: { messages: [{ role: "user", content: prompt }] } }).then(r => r.data?.reply ?? null),
      timeout,
    ]).then(reply => { if (typeof reply === "string" && reply.trim()) setNarrative(reply.trim()); })
      .catch(() => {})
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prompt]);

  if (!prompt && insights.length === 0) return null;

  return (
    <div className="relative overflow-hidden rounded-[28px] p-6 text-white" style={{ background: `linear-gradient(135deg, ${gradientFrom}, ${gradientTo})` }}>
      <div className="absolute bottom-0 right-0 w-40 h-40 rounded-full opacity-15 blur-3xl pointer-events-none" style={{ background: "white" }} />
      <div className="relative z-10 space-y-4">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: "rgba(255,255,255,0.15)" }}>
            <Sparkles className="h-4 w-4" />
          </div>
          <h3 className="text-[14px] font-black">Хулосаи AI</h3>
        </div>
        {loading && !narrative && (
          <div className="space-y-2">
            <div className="h-3 w-full rounded-full bg-white/15 animate-pulse" />
            <div className="h-3 w-3/4 rounded-full bg-white/15 animate-pulse" />
          </div>
        )}
        {narrative && <p className="text-[12.5px] leading-relaxed border-l-2 pl-3" style={{ color: "rgba(255,255,255,0.92)", borderColor: "rgba(255,255,255,0.3)" }}>{narrative}</p>}
        {insights.length > 0 && (
          <div className="space-y-2 pt-1">
            {insights.map((ins, i) => (
              <div key={i} className="flex items-start gap-2 text-[12px] leading-snug" style={{ color: "rgba(255,255,255,0.85)" }}>
                <span className="h-1.5 w-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: TONE_DOT[ins.tone] }} />
                {ins.text}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export type { QuickInsight };
