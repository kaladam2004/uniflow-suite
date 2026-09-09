
REVOKE ALL ON FUNCTION public.dorm_save_priority_policy(uuid, jsonb, jsonb, numeric, numeric, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.dorm_activate_priority_policy(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.dorm_record_review_decision(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dorm_save_priority_policy(uuid, jsonb, jsonb, numeric, numeric, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.dorm_activate_priority_policy(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.dorm_record_review_decision(uuid, text, text, text) TO authenticated;

INSERT INTO public.dorm_geo_points (key, name_tj, name_ru, kind, lat, lng, source, is_verified) VALUES
 ('dushanbe','Душанбе','Душанбе','city',38.5598,68.7870,'public_gazetteer:OpenStreetMap',false),
 ('khujand','Хуҷанд','Худжанд','city',40.2833,69.6333,'public_gazetteer:OpenStreetMap',false),
 ('bokhtar','Бохтар','Бохтар','city',37.8364,68.7800,'public_gazetteer:OpenStreetMap',false),
 ('kulob','Кӯлоб','Куляб','city',37.9092,69.7808,'public_gazetteer:OpenStreetMap',false),
 ('istaravshan','Истаравшан','Истаравшан','city',39.9106,69.0069,'public_gazetteer:OpenStreetMap',false),
 ('panjakent','Панҷакент','Пенджикент','city',39.4953,67.6094,'public_gazetteer:OpenStreetMap',false),
 ('konibodom','Конибодом','Канибадам','city',40.2833,70.4167,'public_gazetteer:OpenStreetMap',false),
 ('isfara','Исфара','Исфара','city',40.1250,70.6250,'public_gazetteer:OpenStreetMap',false),
 ('vahdat','Ваҳдат','Вахдат','city',38.5567,69.0189,'public_gazetteer:OpenStreetMap',false),
 ('hisor','Ҳисор','Гиссар','city',38.5256,68.5511,'public_gazetteer:OpenStreetMap',false),
 ('tursunzoda','Турсунзода','Турсунзаде','city',38.5108,68.2308,'public_gazetteer:OpenStreetMap',false),
 ('rogun','Роғун','Рогун','city',38.6947,69.7381,'public_gazetteer:OpenStreetMap',false),
 ('nurek','Норак','Нурек','city',38.3892,69.3167,'public_gazetteer:OpenStreetMap',false),
 ('khorugh','Хоруғ','Хорог','city',37.4897,71.5514,'public_gazetteer:OpenStreetMap',false),
 ('darvoz','Дарвоз','Дарваз','district',38.4667,70.8833,'public_gazetteer:OpenStreetMap',false),
 ('rasht','Рашт','Рашт','district',39.0206,70.3781,'public_gazetteer:OpenStreetMap',false),
 ('tavildara','Тавилдара','Тавильдара','district',38.6944,70.4667,'public_gazetteer:OpenStreetMap',false),
 ('murghob','Мурғоб','Мургаб','district',38.1706,73.9669,'public_gazetteer:OpenStreetMap',false),
 ('vanj','Ванҷ','Ванч','district',38.3833,71.4500,'public_gazetteer:OpenStreetMap',false),
 ('shahrinav','Шаҳринав','Шахринав','district',38.5744,68.3400,'public_gazetteer:OpenStreetMap',false),
 ('yovon','Ёвон','Яван','district',38.3139,69.0450,'public_gazetteer:OpenStreetMap',false),
 ('danghara','Данғара','Дангара','district',38.0958,69.3308,'public_gazetteer:OpenStreetMap',false),
 ('farkhor','Фархор','Фархор','district',37.4931,69.4008,'public_gazetteer:OpenStreetMap',false),
 ('panj','Панҷ','Пяндж','district',37.2361,69.0958,'public_gazetteer:OpenStreetMap',false),
 ('shahritus','Шаҳритус','Шахритус','district',37.2650,68.1400,'public_gazetteer:OpenStreetMap',false),
 ('gharm','Ғарм','Гарм','district',39.0000,70.3167,'public_gazetteer:OpenStreetMap',false),
 ('ayni','Айнӣ','Айни','district',39.3922,68.5378,'public_gazetteer:OpenStreetMap',false),
 ('zafarobod','Зафаробод','Зафарабад','district',40.2333,68.8000,'public_gazetteer:OpenStreetMap',false),
 ('spitamen','Спитамен','Спитамен','district',40.2000,69.2333,'public_gazetteer:OpenStreetMap',false),
 ('bobojon_ghafurov','Бобоҷон Ғафуров','Бободжон Гафуров','district',40.2200,69.7100,'public_gazetteer:OpenStreetMap',false)
ON CONFLICT (key) DO NOTHING;
