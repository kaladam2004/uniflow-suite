"""
Seed script: creates superadmin@smartums.tj and the primary demo role users
with Argon2 / bcrypt hashed passwords.
Default password: Smart2026
"""
import asyncio
from uuid import uuid4
from sqlalchemy import text
from app.core.db import AsyncSessionLocal
from app.core.security import hash_password

PASSWORD = "Smart2026"

ROLE_USERS = [
    {
        "email": "superadmin@smartums.tj",
        "role": "super_admin",
        "first_name": "Супер",
        "last_name": "Администратор",
        "middle_name": "Низоми",
    },
    {
        "email": "rector@smartums.tj",
        "role": "rector",
        "first_name": "Эмомалӣ",
        "last_name": "Раҳмонов",
        "middle_name": "Шарипович",
    },
    {
        "email": "council@smartums.tj",
        "role": "academic_council",
        "first_name": "Парвиз",
        "last_name": "Олимов",
        "middle_name": "Каримович",
    },
    {
        "email": "dean@smartums.tj",
        "role": "dean",
        "first_name": "Бахтиёр",
        "last_name": "Ҳайдаров",
        "middle_name": "Раҳимович",
    },
    {
        "email": "vicedean@smartums.tj",
        "role": "vice_dean",
        "first_name": "Далер",
        "last_name": "Каримов",
        "middle_name": "Шарипович",
    },
    {
        "email": "hod@smartums.tj",
        "role": "head_of_department",
        "first_name": "Раҳим",
        "last_name": "Сафаров",
        "middle_name": "Олимович",
    },
    {
        "email": "registrar@smartums.tj",
        "role": "registrar",
        "first_name": "Тахмина",
        "last_name": "Назарова",
        "middle_name": "Каримовна",
    },
    {
        "email": "exam@smartums.tj",
        "role": "exam_manager",
        "first_name": "Усмон",
        "last_name": "Юсупов",
        "middle_name": "Бахтиёрович",
    },
    {
        "email": "test@smartums.tj",
        "role": "test_center_admin",
        "first_name": "Шавкат",
        "last_name": "Шарипов",
        "middle_name": "Назарович",
    },
    {
        "email": "library@smartums.tj",
        "role": "librarian",
        "first_name": "Зебо",
        "last_name": "Раҳимова",
        "middle_name": "Сафаровна",
    },
    {
        "email": "dorm@smartums.tj",
        "role": "dormitory_manager",
        "first_name": "Назар",
        "last_name": "Холов",
        "middle_name": "Юсупович",
    },
    {
        "email": "curator@smartums.tj",
        "role": "curator",
        "first_name": "Гулноза",
        "last_name": "Қодирова",
        "middle_name": "Алиевна",
    },
    {
        "email": "parent@smartums.tj",
        "role": "parent",
        "first_name": "Файзалӣ",
        "last_name": "Бобоев",
        "middle_name": "Шарипович",
    },
    {
        "email": "parent1@smartums.tj",
        "role": "parent",
        "first_name": "Файзалӣ",
        "last_name": "Бобоев",
        "middle_name": "Шарипович",
    },
    {
        "email": "teacher1@smartums.tj",
        "role": "teacher",
        "first_name": "Каримҷон",
        "last_name": "Раҳимов",
        "middle_name": "Алиевич",
    },
    {
        "email": "student1@smartums.tj",
        "role": "student",
        "first_name": "Умеда",
        "last_name": "Шоева",
        "middle_name": "Алиевна",
    },
]


async def seed_users():
    print("=" * 60)
    print("Seeding Smart UMS Demo & Admin Users")
    print("=" * 60)

    hashed_pw = hash_password(PASSWORD)

    async with AsyncSessionLocal() as session:
        for u in ROLE_USERS:
            email = u["email"]
            role = u["role"]
            first_name = u["first_name"]
            last_name = u["last_name"]
            middle_name = u["middle_name"]

            # 1. Check or insert auth.users
            res = await session.execute(
                text("SELECT id FROM auth.users WHERE email = :email"),
                {"email": email},
            )
            row = res.fetchone()
            if not row:
                user_id = str(uuid4())
                await session.execute(
                    text(
                        """
                        INSERT INTO auth.users (
                            id, aud, role, email, encrypted_password,
                            email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                            created_at, updated_at
                        ) VALUES (
                            :id, 'authenticated', 'authenticated', :email, :password,
                            now(), '{"provider":"email","providers":["email"]}'::jsonb,
                            cast(:user_meta as jsonb),
                            now(), now()
                        )
                        """
                    ),
                    {
                        "id": user_id,
                        "email": email,
                        "password": hashed_pw,
                        "user_meta": f'{{"first_name": "{first_name}", "last_name": "{last_name}", "locale": "tg"}}',
                    },
                )
                print(f"  + Created user: {email}")
            else:
                user_id = str(row[0])
                # Ensure password matches
                await session.execute(
                    text("UPDATE auth.users SET encrypted_password = :password, updated_at = now() WHERE id = :id"),
                    {"id": user_id, "password": hashed_pw},
                )
                print(f"  * Updated user password: {email}")

            # 2. Check or upsert profiles
            await session.execute(
                text(
                    """
                    INSERT INTO public.profiles (
                        user_id, email, first_name, last_name, middle_name,
                        locale, status, must_change_password, created_at, updated_at
                    ) VALUES (
                        :user_id, :email, :first_name, :last_name, :middle_name,
                        'tg', 'active', false, now(), now()
                    )
                    ON CONFLICT (user_id) DO UPDATE SET
                        first_name = EXCLUDED.first_name,
                        last_name = EXCLUDED.last_name,
                        middle_name = EXCLUDED.middle_name,
                        status = 'active',
                        updated_at = now()
                    """
                ),
                {
                    "user_id": user_id,
                    "email": email,
                    "first_name": first_name,
                    "last_name": last_name,
                    "middle_name": middle_name,
                },
            )

            # 3. Check or insert user_roles
            res_role = await session.execute(
                text("SELECT id FROM public.user_roles WHERE user_id = :user_id AND role = CAST(:role AS app_role) AND revoked_at IS NULL"),
                {"user_id": user_id, "role": role},
            )
            if not res_role.fetchone():
                await session.execute(
                    text(
                        """
                        INSERT INTO public.user_roles (user_id, role, granted_at)
                        VALUES (:user_id, CAST(:role AS app_role), now())
                        """
                    ),
                    {"user_id": user_id, "role": role},
                )
                print(f"    -> Granted role: {role}")

        # Create parent profile and student linkage for parent1
        res_p = await session.execute(text("SELECT id FROM auth.users WHERE email = 'parent1@smartums.tj'"))
        p_row = res_p.fetchone()
        res_s = await session.execute(text("SELECT id FROM public.students LIMIT 1"))
        s_row = res_s.fetchone()

        if p_row and s_row:
            p_uid = str(p_row[0])
            s_id = str(s_row[0])
            res_prof = await session.execute(
                text("SELECT id FROM public.parent_profiles WHERE user_id = :uid"),
                {"uid": p_uid}
            )
            prof_row = res_prof.fetchone()
            if not prof_row:
                p_prof_id = str(uuid4())
                await session.execute(
                    text("""
                        INSERT INTO public.parent_profiles (id, user_id, relation, workplace, created_at, updated_at)
                        VALUES (:id, :uid, 'father', 'Донишгоҳ', now(), now())
                    """),
                    {"id": p_prof_id, "uid": p_uid}
                )
            else:
                p_prof_id = str(prof_row[0])

            # Link parent to student
            res_link = await session.execute(
                text("SELECT id FROM public.parent_students WHERE parent_id = :pid AND student_id = :sid"),
                {"pid": p_prof_id, "sid": s_id}
            )
            if not res_link.fetchone():
                await session.execute(
                    text("""
                        INSERT INTO public.parent_students (id, parent_id, student_id, is_primary, created_at)
                        VALUES (:id, :pid, :sid, true, now())
                    """),
                    {"id": str(uuid4()), "pid": p_prof_id, "sid": s_id}
                )
                print(f"    -> Linked parent to student: {s_id}")

        await session.commit()
    print("✓ Seeding completed successfully!")


if __name__ == "__main__":
    asyncio.run(seed_users())
