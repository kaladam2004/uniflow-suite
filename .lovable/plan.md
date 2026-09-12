# Voice UI Command — Critical Repair

## Натиҷа
- «Привет UMS» танҳо ҳангоми бе фармон гуфтан AI Chat-ро мекушояд ва сабти овозро оғоз мекунад.
- Бо клик кушодани AI Chat сабтро худкор оғоз намекунад.
- «Hey UMS …» фармонро иҷро мекунад, AI Chat-ро намекушояд.
- Фармонҳои тоҷикӣ, русӣ ва англисӣ бо талаффузу синонимҳои маъмул route ва filter-и воқеиро истифода мебаранд.

## Ислоҳ
1. Wake-word detection-ро аз command collection ҷудо мекунам: listener баъди trigger фармони ҳамон ҷумла ё натиҷаи навбатии SpeechRecognition-ро дар муҳлати кӯтоҳ ҷамъ мекунад.
2. «Привет UMS»-ро танҳо ҳамчун greeting-и холӣ мешиносам; агар баъдаш фармон бошад, онро ҳамчун command иҷро мекунам.
3. Normalization ва punctuation/ASR variants-ро мустаҳкам намуда, duplicate trigger ва result chunks-ро бехатар идора мекунам.
4. Route matching-ро аз filter matching ҷудо мекунам, то «корбарон … омӯзгоронро filter» саҳифаи корбаронро интихоб кунад, на саҳифаи омӯзгорон.
5. Танҳо route-ҳои sidebar-и role-и воридшуда истифода мешаванд; URL filter-ҳо бо UI-и саҳифа ҳамоҳанг мемонанд.

## Санҷиш
- Unit tests: single-result, split-result, Tajik/Russian/English, synonyms, pronunciation variants, accidental speech rejection.
- Frontend E2E: wake → navigation → URL filter → visible filtered state; click-open → no auto-record.
- Typecheck, targeted tests, build, console/network/runtime checks.

## Technical details
- Existing `useWakeWord`, `useVoiceCommands`, navigation registry, route matcher, and page filters are repaired rather than duplicated.
- No audio is stored; microphone permission handling and cleanup remain intact.
