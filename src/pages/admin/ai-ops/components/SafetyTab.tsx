import { useEffect, useState } from "react";
import { ShieldAlert, Lock, EyeOff, Filter } from "lucide-react";
import { fetchModerationFlags } from "../lib/api";
import { StatCard, SectionCard, Loading, Empty, Badge, fmtDate } from "./shared";

const SAFETY_RULES = [
  {
    icon: Filter, color: "hsl(347 89% 61%)", title: "Ошкоркунии Prompt-Injection",
    desc: "ai-chat дар ҳар паём аз рӯи 7 regex-намуна санҷиш мекунад (ignore previous instructions, act as admin ва ғ.). Ошкоршуда — огоҳинома ба AI илова мешавад ва ба ai_moderation_flags сабт мешавад (амал қатъ намешавад, танҳо назорат карда мешавад).",
  },
  {
    icon: EyeOff, color: "hsl(258 90% 66%)", title: "Пинҳонкунии ҳувияти провайдер",
    desc: "ai-chat ва library-chat ҳеҷ гоҳ номи Google/OpenAI/Anthropic/Groq/Lovable-ро дар ҷавоб намедиҳанд — филтри regex ҳама зикри провайдер/модел-ро бо \"Smart UMS AI\" иваз мекунад.",
  },
  {
    icon: Lock, color: "hsl(160 84% 39%)", title: "Маҳдудияти tool аз рӯи нақш",
    desc: "ai-assistant 19 функсияи маълумотиро танҳо ба ролҳои иҷозатдор (ROLE_TOOLS) пешниҳод мекунад; AI танҳо метавонад tool-ҳои иҷозатдодашударо даъват кунад. Санҷиши воқеӣ бо RLS-и Postgres анҷом мешавад.",
  },
  {
    icon: ShieldAlert, color: "hsl(38 92% 50%)", title: "Fail-safe дар баҳодиҳии AI",
    desc: "ai-quiz-grade ҳангоми хатои AI ба ҷои қатъ шудан 0 балл медиҳад — донишҷӯ ҳеҷ гоҳ бидуни натиҷа намемонад.",
  },
];

export function SafetyTab() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [flags, setFlags] = useState<any[] | null>(null);

  useEffect(() => { fetchModerationFlags(50).then(setFlags).catch(() => setFlags([])); }, []);

  return (
    <div className="p-6 w-full space-y-5">
      <SectionCard title="Қоидаҳои бехатарӣ (дар код)" subtitle="Феҳристи воқеии механизмҳои бехатарии AI дар система">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {SAFETY_RULES.map(r => (
            <div key={r.title} className="rounded-lg border p-3" style={{ borderColor: "hsl(var(--border))" }}>
              <div className="flex items-center gap-2 mb-1.5">
                <r.icon size={13} style={{ color: r.color }} />
                <span className="text-xs font-semibold" style={{ color: "hsl(var(--foreground))" }}>{r.title}</span>
              </div>
              <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>{r.desc}</p>
            </div>
          ))}
        </div>
      </SectionCard>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Ҳушдорҳои модератсия (умумӣ дар феҳрист)" value={String(flags?.length ?? 0)} color="hsl(347 89% 61%)" icon={ShieldAlert} />
      </div>

      <SectionCard title="Ҳушдорҳои модератсия" subtitle="ai_moderation_flags — ҳама ҳолатҳое, ки детектори prompt-injection-и ai-chat фаъол шудааст">
        {flags === null ? <Loading /> : flags.length === 0 ? <Empty text="Ягон ҳушдор сабт нашудааст" /> : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-1.5">
            {flags.map(f => (
              <div key={f.id} className="rounded-lg px-3 py-2" style={{ background: "hsl(var(--muted))" }}>
                <div className="flex items-center gap-2 mb-1">
                  <Badge color="hsl(347 89% 61%)">{f.source_operation}</Badge>
                  <span className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>{f.actor_email ?? "номаълум"}</span>
                  <span className="text-xs ml-auto" style={{ color: "hsl(var(--muted-foreground))" }}>{fmtDate(f.created_at)}</span>
                </div>
                <p className="text-xs truncate" style={{ color: "hsl(var(--foreground))" }}>{f.message_excerpt}</p>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
