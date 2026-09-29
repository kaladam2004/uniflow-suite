-- audit_logs ҳеҷ гоҳ ягон INSERT policy надошт — logAudit() (лоиҳаи умумӣ,
-- аллакай дар UsersPage.tsx, ApprovalInboxPage.tsx ва ғайра истифода шуда)
-- бидуни хато "муваффақ" бармегашт, вале воқеан ҳеҷ сатре сабт намешуд
-- (RLS-и default-deny бидуни INSERT policy). Ин ҳамаи audit trail-ҳои
-- системаро (аз ҷумла Document & Approval Center-и нав) хомӯшона вайрон
-- мекард. Ислоҳи воқеӣ, production-safe: ҳар корбари аутентификатсияшуда
-- метавонад танҳо БА НОМИ ХУДАШ (actor_id = auth.uid()) сабти audit илова
-- кунад — ҳеҷ гоҳ аз номи дигар корбар не.

DROP POLICY IF EXISTS "audit_logs_insert_own" ON public.audit_logs;
CREATE POLICY "audit_logs_insert_own"
  ON public.audit_logs FOR INSERT TO authenticated
  WITH CHECK (actor_id = auth.uid());
