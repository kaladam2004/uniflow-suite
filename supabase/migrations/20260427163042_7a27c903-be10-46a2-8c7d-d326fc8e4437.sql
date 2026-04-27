-- Reset password for all demo accounts to a known value: Demo12345!
-- Also ensure email is confirmed and must_change_password = false so quick-login works.

UPDATE auth.users
SET
  encrypted_password = crypt('Demo12345!', gen_salt('bf')),
  email_confirmed_at = COALESCE(email_confirmed_at, now()),
  updated_at = now()
WHERE email LIKE '%@demo.uni';

UPDATE public.profiles
SET must_change_password = false,
    status = 'active',
    updated_at = now()
WHERE email LIKE '%@demo.uni';