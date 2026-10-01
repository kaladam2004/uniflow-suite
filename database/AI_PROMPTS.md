# Дастурҳои AI (промтҳо) — SMART UMS

Ҳамаи промтҳо дар repository нигоҳ дошта шудаанд ва бо код/migration-ҳо худкор барқарор мешаванд.

## Дар база (бо migration-ҳо барқарор мешаванд)
| Промт | Ҷой |
|---|---|
| Қоидаҳои пинҳон кардани провайдер, `base_rules`, `general_system_prompt` (ai-chat), `system_prompt` (ai-assistant) | `migrations/061_20260708000004_ai_prompt_seed.sql` |
| Промтҳои ҳар нақш (`ai_role_access.custom_system_prompt`) | `migrations/016_...` (сатри 211), `migrations/017_...` (сатрҳои 50–65) |
| `ai_config.system_prompt` | `migrations/016_...` (сатри 275), `migrations/061_...` (сатри 177) |

## Дар edge function-ҳо (бо deploy барқарор мешаванд)
| Функсия | Промт |
|---|---|
| `ai-assistant/index.ts` | `SYSTEM_PROMPT` (сатри ~659) — ёрдамчии нақшӣ |
| `ai-chat/index.ts` | `GENERAL_SYSTEM_PROMPT` (сатри ~604) ва промти нақшӣ (~703) |
| `library-chat/index.ts` | промти китобхона / RAG (~145) |
| `ai-quiz-generate/index.ts` | тартибдиҳандаи тест (~238) |
| `ai-quiz-grade/index.ts`, `_shared/quizGrading.ts` | `GRADE_SYSTEM_PROMPT` |
| `syllabus-generate/index.ts` | тартиб додани силлабус |
| `voice-command/index.ts` | фармонҳои овозӣ (~58) |
| `voice-to-text/index.ts` | промти транскрипсияи тоҷикӣ |
| `ai-schedule-generate`, `ai-schedule-optimize`, `ai-schedule-validate` | ҷадвали дарсҳо |
| `_shared/aiAdvice.ts` | маслиҳатҳои AI |

## Эзоҳ
Агар Супер Админ промтҳоро дар саҳифаи AI Ops дастӣ иваз карда бошад, он тағйирот танҳо дар базаи таваққуфшуда ҳаст ва ҳоло гирифта намешавад. Нусхаи дар боло овардашуда — охирин нусхаи repository аст.
