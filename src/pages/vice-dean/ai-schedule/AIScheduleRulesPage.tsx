import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Loader2, ListChecks, Settings as SettingsIcon, ShieldCheck, SlidersHorizontal } from "lucide-react";
import i18n from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface RulesRow {
  faculty_id: string | null;
  max_teacher_daily: number;
  max_group_daily: number;
  day_balance_weight: number;
  subject_spread_penalty: number;
  teacher_overload_penalty: number;
  morning_preference_weight: number;
  gap_penalty_weight: number;
  exact_room_match_bonus: number;
}

const HARD_CONSTRAINTS = [
  {
    tg: "Такрори гурӯҳ/устод/утоқ дар як вақт", ru: "Двойное бронирование группы/преподавателя/аудитории",
    detailTg: "Ду дарс наметавонанд ҳамзамон дар як вақт як гурӯҳ, як устод ё як утоқро истифода баранд.",
    detailRu: "Два занятия не могут одновременно занимать одну группу, одного преподавателя или одну аудиторию.",
  },
  {
    tg: "Мутобиқати намуди аудитория", ru: "Соответствие типа аудитории",
    detailTg: "Лаборатория → танҳо утоқи лаб/компютерӣ; Маъруза → танҳо толори лексия; Семинар → лексия ё семинар.",
    detailRu: "Лаб. занятие → только лаборатория/компьютерный класс; лекция → только лекционная; семинар → лекционная или семинарская.",
  },
  {
    tg: "Гунҷоиши утоқ ва андозаи гурӯҳ", ru: "Вместимость аудитории и размер группы",
    detailTg: "Гурӯҳ ба утоқе ҷойгир намешавад, ки гунҷоишаш аз шумораи донишҷӯён камтар аст.",
    detailRu: "Группа не может быть размещена в аудитории меньшей вместимости, чем число студентов.",
  },
  {
    tg: "Дастрасии эъломшудаи устод", ru: "Заявленная доступность преподавателя",
    detailTg: "Агар устод барои як рӯз вақти дастрасро эълом карда бошад, дарсаш танҳо дар он вақт ҷойгир мешавад. Рӯзи бе эълом — маҳдудият надорад.",
    detailRu: "Если преподаватель указал доступное время на день, занятие ставится только в это окно. День без заявки — без ограничений.",
  },
] as const;

export default function AIScheduleRulesPage() {
  const isRu = i18n.language === "ru";
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "vice_dean" || r.role === "dean")?.faculty_id ?? null;

  const { data: rules, isLoading } = useQuery({
    queryKey: ["ai-schedule-rules-reference", facultyId],
    queryFn: async (): Promise<RulesRow | null> => {
      const { data, error } = await supabase
        .from("scheduling_rules")
        .select("faculty_id, max_teacher_daily, max_group_daily, day_balance_weight, subject_spread_penalty, teacher_overload_penalty, morning_preference_weight, gap_penalty_weight, exact_room_match_bonus")
        .or(`faculty_id.eq.${facultyId},faculty_id.is.null`)
        .order("faculty_id", { ascending: false, nullsFirst: false });
      if (error) throw error;
      return (data as RulesRow[] | null)?.[0] ?? null;
    },
    enabled: !!facultyId,
  });

  const SOFT_RULES = rules ? [
    { label: isRu ? "Макс. занятий/день (преподаватель)" : "Ҳадди дарс/рӯз (устод)", v: rules.max_teacher_daily },
    { label: isRu ? "Макс. занятий/день (группа)" : "Ҳадди дарс/рӯз (гурӯҳ)", v: rules.max_group_daily },
    { label: isRu ? "Вес баланса дней" : "Вазни мутавозинии рӯзҳо", v: rules.day_balance_weight },
    { label: isRu ? "Штраф за повтор предмета/день" : "Ҷарима барои такрори фан/рӯз", v: rules.subject_spread_penalty },
    { label: isRu ? "Штраф за перегрузку преподавателя" : "Ҷарима барои сербории устод", v: rules.teacher_overload_penalty },
    { label: isRu ? "Предпочтение утренних часов" : "Афзалияти соатҳои субҳ", v: rules.morning_preference_weight },
    { label: isRu ? "Штраф за окна" : "Ҷарима барои холигӣ", v: rules.gap_penalty_weight },
    { label: isRu ? "Бонус за точный тип аудитории" : "Бонуси мутобиқати дақиқ", v: rules.exact_room_match_bonus },
  ] : [];

  return (
    <div className="space-y-5 pb-10">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{isRu ? "Правила и ограничения" : "Қоидаҳо ва маҳдудиятҳо"}</h1>
        <p className="mt-1 text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
          {isRu ? "Ограничения, которые AI-генератор должен соблюдать при построении расписания (CSP constraints)." : "Маҳдудиятҳое, ки генератори AI ҳангоми сохтани ҷадвал бояд риоя кунад (CSP constraints)."}
        </p>
      </div>

      <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="mb-3 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4" style={{ color: "hsl(0 84% 45%)" }} />
          <h3 className="text-[13.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{isRu ? "Жёсткие ограничения" : "Маҳдудиятҳои сахт"}</h3>
          <span className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>— {isRu ? "встроены в алгоритм, не настраиваются" : "дар алгоритм ҷойгиранд, конфигур намешаванд"}</span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {HARD_CONSTRAINTS.map((c) => (
            <div key={c.tg} className="rounded-xl p-3" style={{ background: "hsl(0 84% 52% / 0.05)", border: "1px solid hsl(0 84% 52% / 0.15)" }}>
              <p className="text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{isRu ? c.ru : c.tg}</p>
              <p className="mt-0.5 text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? c.detailRu : c.detailTg}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4" style={{ color: "hsl(38 84% 38%)" }} />
            <h3 className="text-[13.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{isRu ? "Мягкие правила (текущие значения)" : "Қоидаҳои нарм (арзишҳои ҷорӣ)"}</h3>
          </div>
          <Link to="/vice-dean/ai-schedule/settings" className="flex items-center gap-1.5 text-[11.5px] font-semibold" style={{ color: "hsl(217 80% 48%)" }}>
            <SettingsIcon className="h-3.5 w-3.5" /> {isRu ? "Изменить" : "Тағйир додан"}
          </Link>
        </div>
        {isLoading ? (
          <div className="flex h-24 items-center justify-center"><Loader2 className="h-5 w-5 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} /></div>
        ) : !rules ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <ListChecks className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "scheduling_rules ещё не настроены для этого факультета" : "scheduling_rules барои ин факултет ҳанӯз танзим нашудааст"}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {SOFT_RULES.map((r) => (
              <div key={r.label} className="rounded-xl p-3" style={{ background: "hsl(var(--muted)/0.5)" }}>
                <p className="text-[16px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{r.v}</p>
                <p className="mt-0.5 text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{r.label}</p>
              </div>
            ))}
          </div>
        )}
        {rules && (
          <p className="mt-3 text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            {rules.faculty_id ? (isRu ? "Значения этого факультета." : "Арзишҳои ин факултет.") : (isRu ? "Общие значения по умолчанию (факультет свои не задал)." : "Арзишҳои умумии пешфарз (факултет арзиши худро таъин накардааст).")}
          </p>
        )}
      </div>
    </div>
  );
}
