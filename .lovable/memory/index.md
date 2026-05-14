# Memory: index.md
Updated: just now

# Project Memory

## Core
SMART UMS — university management system for Tajikistan. Stack: React + Vite + Tailwind + Lovable Cloud (Supabase).
Tajik national accent design: primary crimson (354 78% 42%), secondary navy (218 60% 22%), accent gold (42 78% 52%). All HSL semantic tokens in index.css.
Bilingual interface: Tajik (default) + Russian via i18next. All UI text via t() — never hardcode.
15 roles in app_role enum. Roles stored in user_roles table (NEVER on profiles). Use has_role()/has_any_role() SECURITY DEFINER functions in RLS.
Soft delete on faculties/departments/groups/profiles/students/subjects/curriculum_plans/classrooms via deleted_at.
Final grade formula: ((R1+R2)/4 - 1) + (E/2 + 1). Letter scale: 90-100=A, 76-89=B, 70-75=C, 50-69=D, 0-49=F. Trigger auto-recomputes final_results.
Schedule conflict prevention via unique partial indexes (group/teacher/classroom × semester+weekday+slot+week_type).
Helper enums + labels in src/lib/enums.ts. PageHeader component in src/components/PageHeader.tsx.

## Memories
- [Phase 0 status](mem://phases/phase-0) — Foundation: roles, profiles, audit, auth flow, app shell, super admin screens
- [Phase 1 status](mem://phases/phase-1) — All DB for Phases 1–6 deployed; UI for Phase 1 done; UI for 2–6 pending
- [AI Assistant RBAC](mem://features/ai-assistant) — ai-assistant edge fn with 16 role-gated tools, RLS via userClient, no data leak
- [Access Matrix](src/lib/access/accessMatrix.ts) — canonical role × entity scope reference (frontend); DB RLS is enforcement
