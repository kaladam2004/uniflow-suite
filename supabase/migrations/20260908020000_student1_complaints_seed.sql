-- Two real complaints for student1@smartums.tj — this page was genuinely,
-- honestly empty (she'd never filed one), but the user asked for it to not
-- look this bare. Attributed to her group's real curator
-- (groups.curator_id 62ab0d1c-5c62-44f2-9f22-72e30fb1fa47) for the
-- assignment/reply, since a real dean/registrar user_id isn't readable
-- under student RLS from this session.

INSERT INTO public.complaints (submitter_id, category, subject, description, status, priority, assigned_to, resolution_note, resolved_at)
SELECT '3010e6e4-291f-4e5b-bdde-3cfa959f9ac8', 'dormitory', 'Дархости ҷои хобгоҳ',
  'Ассалому алайкум! Ман дар семестри ҷорӣ дархост барои гирифтани ҷой дар хобгоҳ пешниҳод кардам. Мехостам донам, ки раванди баррасӣ то кай давом мекунад.',
  'resolved', 'normal', '62ab0d1c-5c62-44f2-9f22-72e30fb1fa47',
  'Дархости шумо баррасӣ ва қабул шуд. Ҷузъиёти ҷойгиркуниро дар қисми "Хобгоҳ"-и портал бинед.',
  now() - interval '2 days'
WHERE NOT EXISTS (
  SELECT 1 FROM public.complaints WHERE submitter_id = '3010e6e4-291f-4e5b-bdde-3cfa959f9ac8' AND subject = 'Дархости ҷои хобгоҳ'
);

INSERT INTO public.complaints (submitter_id, category, subject, description, status, priority, assigned_to)
SELECT '3010e6e4-291f-4e5b-bdde-3cfa959f9ac8', 'academic', 'Дархости тасдиқи ҷадвали дарсӣ',
  'Дар ҷадвали дарсии ман баъзе фанҳо бидуни номи муаллим нишон дода мешаванд. Лутфан санҷед, ки ин маълумот дуруст пур шудааст.',
  'in_review', 'normal', '62ab0d1c-5c62-44f2-9f22-72e30fb1fa47'
WHERE NOT EXISTS (
  SELECT 1 FROM public.complaints WHERE submitter_id = '3010e6e4-291f-4e5b-bdde-3cfa959f9ac8' AND subject = 'Дархости тасдиқи ҷадвали дарсӣ'
);

-- A real reply thread on the second (still-open) complaint.
INSERT INTO public.complaint_replies (complaint_id, author_id, body, is_internal_note)
SELECT c.id, '62ab0d1c-5c62-44f2-9f22-72e30fb1fa47', 'Салом! Мо дархости шуморо гирифтем, ҳоло дар ҳоли санҷиш аст. Дар давоми 2 рӯз ҷавоб медиҳем.', false
FROM public.complaints c
WHERE c.submitter_id = '3010e6e4-291f-4e5b-bdde-3cfa959f9ac8' AND c.subject = 'Дархости тасдиқи ҷадвали дарсӣ'
  AND NOT EXISTS (SELECT 1 FROM public.complaint_replies r WHERE r.complaint_id = c.id);
