# Промт барои барқарорсозии SMART UMS дар базаи нав

Ин матнро дар лоиҳаи нав ба AI диҳед:

---

Ин repository-и SMART UMS аст. Базаи маълумотро аз сифр бо ҳамин тартиб барқарор кун. Ҳеҷ чизро ихтироъ ё тағйир надеҳ.

1. `database/00_platform_prerequisites.sql` — танҳо агар extension-ҳо/нақшҳо вуҷуд надошта бошанд.
2. Ҳамаи файлҳои `database/migrations/` аз 001 то 159, маҳз бо тартиби рақам, бе тағйир. Агар migration хато диҳад, қатъ кун ва хаторо гузориш деҳ — онро "ислоҳ" накун.
3. Ҳамаи файлҳои `database/functions/` аз 001 то 102 (ҳар кадом `CREATE OR REPLACE` аст, бехатар такрор мешавад).
4. `database/triggers.sql`, баъд `database/policies.sql`, баъд `database/indexes.sql`, баъд `database/foreign_keys.sql`.
5. Танҳо як маълумот: `database/seed/15_demo_users.sql` — 15 корбар, як корбар барои ҳар нақш, парол `Smart2026`. Ягон маълумоти дигар (донишҷӯён, баҳоҳо, ҷадвал ва ғ.) ворид накун.
6. Ҳамаи edge function-ҳои `supabase/functions/` (бо папкаи `_shared`) deploy кун.
7. Secret-ҳо: `Gemini_API_Key`, `Gemini2_API_Key`, `GROQ_API_KEY`, `CRON_SECRET`, `SEED_SUPERADMIN_PASSWORD`, `SEED_USERS_PASSWORD`. Қиматҳоро аз соҳиби лоиҳа пурс.
8. Санҷиш: бо `superadmin@smartums.tj` / `Smart2026` ворид шав ва тасдиқ кун, ки ҳар 15 нақш ворид мешаванд.

Дастурҳои AI (промтҳо) дар `database/AI_PROMPTS.md` номбар шудаанд — онҳоро тағйир надеҳ.

---
