# SMART UMS — World-Class Upgrade Plan

Сатҳи кор хеле калон аст (UI/UX polish дар 15 нақш + Syllabus AI + аудити ҳамаи AI модулҳо + аудити ниҳоӣ). Бе тақсимбандӣ ин кор дар як session production-ро мешиканад. Ман ин plan-ро пешниҳод мекунам — баъди тасдиқ ҳар фазаро алоҳида иҷро мекунам.

---

## Фаза 1 — UI/UX Foundation Polish (Quick Wins, safe)

Маҳдуд ба shared primitive-ҳо, то ҳамаи 15 нақш ҳамзамон беҳтар шаванд бе risk.

**Файлҳои асосӣ:**
- `src/index.css` — semantic tokens audit, MD3 elevation scale (`--elevation-1..5`), motion tokens (`--ease-standard`, `--ease-emphasized`, `--duration-short/medium/long`), focus ring token
- `tailwind.config.ts` — animation registry (fade, scale, slide, shimmer, ripple), shadow scale aligned to MD3
- `src/components/ui/button.tsx` — ripple/press states, focus-visible, loading variant
- `src/components/ui/card.tsx`, `dialog.tsx`, `sheet.tsx`, `table.tsx`, `input.tsx` — hover/elevation/focus consistency
- `src/components/smart/SmartShell.tsx`, `SmartSidebar.tsx`, `SmartTopbar.tsx` — transition smoothing, active state polish
- `src/components/premium/PremiumStates.tsx` — skeleton, empty, error states unified
- New: `src/components/ui/loading-states.tsx` — standardized skeletons per layout type

**Ҳадафҳо:**
- Як icon system (Lucide, `strokeWidth={1.75}`, 4 sizes)
- Як motion language (200ms standard, 400ms emphasized, cubic-bezier MD3)
- Як focus ring дар ҳамаи interactive elements
- Dark mode contrast audit (tokens only, ҳеҷ hardcoded)
- Mobile tap targets ≥44px

**Risk:** Кам — танҳо primitive-ҳо, ҳамаи саҳифаҳо аллакай инҳоро истифода мебаранд.

---

## Фаза 2 — Syllabus AI Real Academic Generator

Аз template-filler ба воқеан reasoning-driven academic generator.

**Файл:** `supabase/functions/syllabus-generate/index.ts`

**Тағйирот:**
1. **Multi-stage pipeline (chain-of-thought)** ба ҷои як prompt:
   - Stage 1: Content understanding — PDF/DOCX extract → topic clustering
   - Stage 2: Curriculum design — Bloom's taxonomy mapping, prerequisite ordering
   - Stage 3: Learning outcomes — measurable, action-verb-based
   - Stage 4: Weekly plan — lecture + seminar + lab split, time budgeting
   - Stage 5: Assessment design — formative + summative aligned to outcomes
   - Stage 6: Literature & resources — separated primary/secondary
2. **Structured output** бо Zod schema дар ҳар stage
3. **Few-shot examples** аз syllabus-ҳои воқеии донишгоҳ дар system prompt
4. **Validation loop** — агар output incomplete бошад, AI retry бо feedback
5. **Source grounding** — citations ба section-ҳои PDF
6. **Bilingual output** — Tajik primary, Russian secondary

**Frontend touch:** `src/components/syllabus/SyllabusAIWizard.tsx` — show staged progress ("Таҳлили мундариҷа..." → "Тартиби омӯзиш..." → "Натиҷаҳои омӯзиш..." → done).

**Risk:** Миёна — функсия аллакай production-да. Backward-compatible output shape нигоҳ дошта мешавад.

---

## Фаза 3 — AI Modules Audit & Hardening

Барои ҳар модул: prompt quality, error recovery, caching, fallback.

| Модул | Амал |
|---|---|
| `ai-assistant` | Tool result caching (5min), structured logging, semantic memory оид ба нақш |
| `ai-chat` | Conversation summary compression баъди 10 turn |
| `library-chat` | Бо semantic search оғоз шуда; илова: re-ranking, citation snippets |
| `ai-quiz-generate` | Difficulty calibration, distractor quality check |
| `syllabus-generate` | Фаза 2 |
| `ai-schedule-generate` | Constraint validation explicit, ҳозир fake → CSP solver heuristic |
| `calculate_student_risk` | Real features (attendance %, GPA trend, payment status) → weighted model |
| `KnowledgeAI` widget | Frontend polish + grounding badge |

**Shared helper нав:** `supabase/functions/_shared/ai-gateway.ts` (агар вуҷуд надошта бошад) + `_shared/logger.ts` + `_shared/cache.ts` (Deno KV).

**Risk:** Миёна — ҳар edge function алоҳида тест карда мешавад, backward-compatible response shape.

---

## Фаза 4 — Final Audit Report

Аудити воқеӣ ҳамчун student / teacher / dean / rector. Output:
- Quick Wins (≤1 рӯз)
- High Priority (≤1 ҳафта)
- Medium Priority (≤1 моҳ)
- Future Improvements
- World-class бахшҳое, ки расидаанд
- Хатарҳои production

Бе implementation — танҳо ҳисобот.

---

## Тартиб ва тасдиқ

Ман пешниҳод мекунам **Фаза 2 (Syllabus AI)** -ро якум иҷро кунам — он мушаххас, маҳдуд ва high-impact аст. Сипас Фаза 1, баъд Фаза 3, дар охир Фаза 4.

**Лутфан тасдиқ кунед:**
1. Бо ҳамин тартиб (2 → 1 → 3 → 4) идома диҳам?
2. Ё фазаи дигарро аввал хоҳед?
3. Ё ҳамаашро дар як session — фаҳмо, ки ин risk-и шикастани production-ро зиёд мекунад?
