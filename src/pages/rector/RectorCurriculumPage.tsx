/**
 * RectorCurriculumPage — Нақшаҳои таълимӣ (/rector/curriculum).
 *
 * Бар хилофи Шартномаҳо (Contracts), ин ҷо Ректор воқеан ҳуқуқи ПУРРАИ
 * идоракунӣ дорад — на танҳо мушоҳида. Санҷида шуд бевосита аз RLS:
 *   cp_modify (curriculum_plans, FOR ALL) → super_admin, rector,
 *     academic_council, dean, vice_dean
 *   cs_modify (curriculum_subjects, FOR ALL) → ҳамон рӯйхат
 * Яъне Ректор метавонад нақшаи нав созад, онро таҳрир кунад, фанҳоро
 * ба семестрҳо тақсим кунад, тасдиқ/бойгонӣ кунад — айнан монанди
 * Super Admin, зеро RLS воқеан ҳамин ҳуқуқро медиҳад.
 *
 * Аз ҳамин сабаб, аз нусхабардории CurriculumPlansPage.tsx худдорӣ шуд —
 * ҳамон компонент бо eyebrow/title/subtitle-и мувофиқи мақоми Ректор
 * бевосита reuse мешавад (на popup, на нусхаи дигар).
 */
import CurriculumPlansPage from "../admin/CurriculumPlansPage";

export default function RectorCurriculumPage() {
  return (
    <CurriculumPlansPage
      eyebrow="Ректор · Академӣ"
      title="Нақшаҳои таълимӣ"
      subtitle="Шумо ҳамчун Ректор ҳуқуқи пурраи таҳия, таҳрир, тасдиқ ва бойгонии нақшаҳои таълимии донишгоҳро доред."
    />
  );
}
