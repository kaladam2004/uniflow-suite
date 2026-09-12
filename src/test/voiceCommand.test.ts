import { describe, it, expect } from 'vitest';
import { matchRoute, extractFilters } from '@/lib/voice/commandMatcher';
import { SUPER_ADMIN_NAV } from '@/pages/admin/_superAdminNav';

describe('voice command matcher', () => {
  it('opens the users page (tajik)', () => {
    expect(matchRoute('саҳифаи корбаронро кушо', SUPER_ADMIN_NAV)?.item.to).toBe('/super-admin/users');
  });

  it('opens the users page (russian)', () => {
    expect(matchRoute('открой страницу пользователей', SUPER_ADMIN_NAV)?.item.to).toBe('/super-admin/users');
  });

  it('opens departments', () => {
    expect(matchRoute('кафедраҳоро кушо', SUPER_ADMIN_NAV)?.item.to).toBe('/super-admin/departments');
  });

  it('opens the schedule (english)', () => {
    expect(matchRoute('open schedule', SUPER_ADMIN_NAV)?.item.to).toBe('/super-admin/schedule');
  });

  it('extracts a teacher role filter', () => {
    const command = 'саҳифаи корбаронро кушо ва омӯзгоронро филтр кун';
    expect(matchRoute(command, SUPER_ADMIN_NAV)?.item.to).toBe('/super-admin/users');
    expect(extractFilters(command).role).toBe('teacher');
  });

  it('opens students in Tajik, Russian and English', () => {
    for (const command of ['саҳифаи донишҷӯёнро кушо', 'открой студентов', 'open students']) {
      expect(matchRoute(command, SUPER_ADMIN_NAV)?.item.to).toBe('/super-admin/students');
    }
  });

  it('extracts a russian teacher filter and status', () => {
    const f = extractFilters('открой пользователей преподаватели активные');
    expect(f.role).toBe('teacher');
    expect(f.status).toBe('active');
  });

  it('ignores nonsense', () => {
    expect(matchRoute('ҳаво имрӯз хуб аст', SUPER_ADMIN_NAV)).toBeNull();
  });
});
