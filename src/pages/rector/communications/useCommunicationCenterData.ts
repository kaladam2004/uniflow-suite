import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { logAudit } from "@/lib/auditLog";

/* calendar_events / announcement_reads / нав сутунҳои announcements ҳанӯз
   дар типҳои тавлидшуда нестанд (миграцияҳои нав, пас аз татбиқ дар
   Supabase `supabase gen types` бояд аз нав иҷро шавад) — ҳамон намунаи
   fromTable() дар system-control/lib/api.ts */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fromTable(name: string) { return (supabase as any).from(name); }

/* Хатогии PostgREST/Postgres барои сутуни ҳанӯз мавҷуднабуда (миграция
   татбиқ нашудааст) — на хатогии воқеии корбар, бинобар ин бо шакли
   кӯҳна такрор мекунем, на паём медиҳем. */
export function isMissingColumnError(error: unknown): boolean {
  const e = error as { code?: string; message?: string } | null;
  if (!e) return false;
  if (e.code === "42703" || e.code === "PGRST204") return true;
  const msg = (e.message ?? "").toLowerCase();
  return msg.includes("column") && (msg.includes("does not exist") || msg.includes("could not find"));
}

/* PostgrestError-и Supabase instanceof Error НЕСТ — бидуни ин ёрдамчӣ
   .message ҳамеша "Хатогӣ рух дод"-и умумӣ мешуд ва сабаби воқеӣ
   пинҳон мемонд. */
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error && typeof (error as { message: unknown }).message === "string") {
    return (error as { message: string }).message;
  }
  return "Хатогӣ рух дод";
}

/**
 * useCommunicationCenterData — манбаи ягонаи ҳақиқат барои Smart Rector
 * Communication Center (/rector/announcements). Ҷадвали "announcements"
 * (ҳамон RLS-и AnnouncementsPage.tsx-и Super Admin, 12 нақш reuse
 * мекунанд) васеъ карда шуд бо category/priority/campaign_id/
 * attachment/requires_ack/archived_at, якҷоя бо calendar_events
 * (чорабиниҳо) ва announcement_reads (read/reach/acknowledgement воқеӣ).
 *
 * "Кампания" = якчанд қатори announcements, ки як campaign_id доранд —
 * ҳамин тавр як пайғом метавонад ҳамзамон ба якчанд аудитория (Донишҷӯён
 * + Факултети X + Нақши Декан...) равона шавад, вале ҳамчун ЯК корт дар
 * feed намоиш дода мешавад.
 */

export type AppRole =
  | "super_admin" | "rector" | "academic_council" | "dean" | "vice_dean"
  | "head_of_department" | "teacher" | "curator" | "student" | "parent"
  | "registrar" | "librarian" | "dormitory_manager" | "exam_manager" | "test_center_admin";

export const ROLE_LABEL: Record<AppRole, string> = {
  super_admin: "Супер Админ", rector: "Ректор", academic_council: "Шӯрои олимон",
  dean: "Декан", vice_dean: "Муовини декан", head_of_department: "Мудири кафедра",
  teacher: "Омӯзгор", curator: "Куратор", student: "Донишҷӯ", parent: "Волидайн",
  registrar: "Котиботи таълимӣ", librarian: "Китобдор", dormitory_manager: "Мудири хобгоҳ",
  exam_manager: "Мудири имтиҳонот", test_center_admin: "Маркази санҷиш",
};
/* Нақшҳое, ки ҳамчун "ҳадафи расонидан" маънои воқеӣ доранд (на донишҷӯ/
   волидайн — онҳо аллакай тавассути audience-и умумӣ фаро гирифта мешаванд) */
export const TARGETABLE_ROLES: AppRole[] = ["rector", "dean", "vice_dean", "head_of_department", "registrar", "librarian", "dormitory_manager", "exam_manager", "test_center_admin", "academic_council"];

export type StructureKey = "rectorate" | "deanery" | "department" | "office" | "system" | "faculty_staff" | "other";
export const STRUCTURE_LABEL: Record<StructureKey, string> = {
  rectorate: "Раёсат", deanery: "Деканат", department: "Кафедра", office: "Шуъбаҳо",
  system: "Система", faculty_staff: "Омӯзгорон", other: "Дигар",
};
export const STRUCTURE_COLOR: Record<StructureKey, string> = {
  rectorate: "hsl(243 75% 59%)", deanery: "hsl(217 91% 60%)", department: "hsl(160 84% 39%)",
  office: "hsl(38 92% 50%)", system: "hsl(0 0% 45%)", faculty_staff: "hsl(258 90% 66%)", other: "hsl(var(--muted-foreground))",
};
function structureForRole(role: AppRole | null): StructureKey {
  if (!role) return "other";
  if (role === "rector" || role === "academic_council") return "rectorate";
  if (role === "dean" || role === "vice_dean") return "deanery";
  if (role === "head_of_department") return "department";
  if (["registrar", "librarian", "dormitory_manager", "exam_manager", "test_center_admin"].includes(role)) return "office";
  if (role === "super_admin") return "system";
  if (role === "teacher" || role === "curator") return "faculty_staff";
  return "other";
}
const ROLE_PRIORITY: AppRole[] = ["rector", "dean", "vice_dean", "head_of_department", "super_admin", "registrar", "librarian", "dormitory_manager", "exam_manager", "test_center_admin", "academic_council", "teacher", "curator"];

export type Category = "announcement" | "news" | "event" | "urgent" | "system";
export const CATEGORY_LABEL: Record<Category, string> = { announcement: "Эълон", news: "Ахбор", event: "Чорабинӣ", urgent: "Паёми фаврӣ", system: "Эълони системавӣ" };
export const CATEGORY_COLOR: Record<Category, string> = {
  announcement: "hsl(217 91% 60%)", news: "hsl(258 90% 66%)", event: "hsl(160 84% 39%)",
  urgent: "hsl(0 84% 60%)", system: "hsl(38 92% 50%)",
};
export type Priority = "low" | "normal" | "high" | "urgent";
export const PRIORITY_LABEL: Record<Priority, string> = { low: "Паст", normal: "Оддӣ", high: "Муҳим", urgent: "Фаврӣ" };
export const PRIORITY_COLOR: Record<Priority, string> = {
  low: "hsl(var(--muted-foreground))", normal: "hsl(217 91% 60%)", high: "hsl(38 92% 50%)", urgent: "hsl(0 84% 60%)",
};

export const AUDIENCE_LABEL: Record<string, string> = { all: "Ҳама донишгоҳ", students: "Донишҷӯён", teachers: "Омӯзгорон", parents: "Волидайн", staff: "Кормандон", faculty: "Факултети мушаххас", group: "Гурӯҳи мушаххас", role: "Нақши мушаххас" };

export interface AnnouncementRow {
  id: string; title: string; body: string; audience: string; is_pinned: boolean; is_published: boolean;
  expires_at: string | null; created_at: string; published_at: string | null; author_id: string;
  faculty_id: string | null; group_id: string | null; target_role: string | null;
  category: Category; priority: Priority; campaign_id: string | null;
  attachment_url: string | null; attachment_name: string | null; requires_ack: boolean; archived_at: string | null;
}
export interface EventRow {
  id: string; title: string; description: string | null; type: string; start_at: string; end_at: string;
  all_day: boolean; location: string | null; faculty_id: string | null; group_id: string | null; created_by: string | null; created_at: string;
}
export interface FeedItem {
  kind: "announcement" | "event";
  id: string; campaignId: string | null; title: string; body: string; createdAt: string;
  authorId: string | null; structure: StructureKey; authorName: string; authorRole: AppRole | null;
  category: Category | null; priority: Priority | null;
  audienceChips: string[]; facultyNames: string[]; groupNames: string[]; targetRoleLabels: string[];
  isPinned: boolean; isExpired: boolean; isUpcoming: boolean; isScheduled: boolean; isArchived: boolean; requiresAck: boolean;
  eventType: string | null; attachmentUrl: string | null; attachmentName: string | null;
  readCount: number; ackCount: number;
  memberIds: string[]; // ҳамаи announcements-и ин кампания (барои edit/delete/archive якҷоя)
  raw: AnnouncementRow | EventRow;
}

export function useCommunicationCenterData() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: announcements = [], isLoading: annLoading } = useQuery({
    queryKey: ["comm-announcements"],
    queryFn: async (): Promise<AnnouncementRow[]> => {
      const { data, error } = await supabase.from("announcements").select("*").is("deleted_at", null).order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as AnnouncementRow[];
    },
  });

  const { data: events = [], isLoading: evLoading } = useQuery({
    queryKey: ["comm-events"],
    queryFn: async (): Promise<EventRow[]> => {
      const { data, error } = await fromTable("calendar_events").select("*").order("start_at", { ascending: false }).limit(500);
      if (error) throw error;
      return (data ?? []) as unknown as EventRow[];
    },
  });

  const annIds = useMemo(() => announcements.map(a => a.id), [announcements]);
  const { data: reads = [] } = useQuery({
    queryKey: ["comm-reads", annIds.join(",")],
    queryFn: async (): Promise<{ announcement_id: string; acknowledged_at: string | null }[]> => {
      const { data } = await fromTable("announcement_reads").select("announcement_id, acknowledged_at").in("announcement_id", annIds);
      return data ?? [];
    },
    enabled: annIds.length > 0,
  });

  const authorIds = useMemo(() => [...new Set([...announcements.map(a => a.author_id), ...events.map(e => e.created_by).filter((x): x is string => !!x)])], [announcements, events]);

  const { data: authorProfiles = [] } = useQuery({
    queryKey: ["comm-author-profiles", authorIds.join(",")],
    queryFn: async () => { const { data } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", authorIds); return data ?? []; },
    enabled: authorIds.length > 0,
  });
  const { data: authorRoles = [] } = useQuery({
    queryKey: ["comm-author-roles", authorIds.join(",")],
    queryFn: async () => {
      const { data } = await supabase.from("user_roles").select("user_id, role").in("user_id", authorIds).is("revoked_at", null);
      return (data ?? []) as { user_id: string; role: AppRole }[];
    },
    enabled: authorIds.length > 0,
  });

  const { data: faculties = [] } = useQuery({
    queryKey: ["comm-faculties"],
    queryFn: async () => { const { data } = await supabase.from("faculties").select("id, name_tg").is("deleted_at", null).order("name_tg"); return data ?? []; },
  });
  const { data: groups = [] } = useQuery({
    queryKey: ["comm-groups"],
    queryFn: async () => { const { data } = await supabase.from("groups").select("id, name, faculty_id, course").is("deleted_at", null).order("name"); return data ?? []; },
  });

  /* ── Ҳисоби воқеии қабулкунандагон барои ҳар ҳадаф (барои preview) ── */
  const { data: studentCounts = { total: 0, byFaculty: new Map<string, number>(), byGroup: new Map<string, number>() } } = useQuery({
    queryKey: ["comm-student-counts"],
    queryFn: async () => {
      const { data } = await supabase.from("students").select("faculty_id, group_id").eq("status", "active").is("deleted_at", null).limit(20000);
      const byFaculty = new Map<string, number>(); const byGroup = new Map<string, number>();
      (data ?? []).forEach(s => {
        if (s.faculty_id) byFaculty.set(s.faculty_id, (byFaculty.get(s.faculty_id) ?? 0) + 1);
        if (s.group_id) byGroup.set(s.group_id, (byGroup.get(s.group_id) ?? 0) + 1);
      });
      return { total: (data ?? []).length, byFaculty, byGroup };
    },
  });
  const { data: roleCounts = new Map<string, number>() } = useQuery({
    queryKey: ["comm-role-counts"],
    queryFn: async () => {
      const { data } = await supabase.from("user_roles").select("role").is("revoked_at", null).limit(20000);
      const m = new Map<string, number>();
      (data ?? []).forEach(r => m.set(r.role, (m.get(r.role) ?? 0) + 1));
      return m;
    },
  });
  const teacherCount = roleCounts.get("teacher") ?? 0;
  const staffCount = ["registrar", "librarian", "dormitory_manager", "exam_manager", "test_center_admin"].reduce((s, r) => s + (roleCounts.get(r) ?? 0), 0);
  const parentCount = roleCounts.get("parent") ?? 0;

  function estimateRecipients(sel: { all: boolean; students: boolean; teachers: boolean; parents: boolean; staff: boolean; facultyIds: string[]; groupIds: string[]; roles: string[] }): number {
    if (sel.all) return studentCounts.total + teacherCount + parentCount + staffCount;
    let total = 0;
    if (sel.students) total += studentCounts.total;
    if (sel.teachers) total += teacherCount;
    if (sel.parents) total += parentCount;
    if (sel.staff) total += staffCount;
    sel.facultyIds.forEach(id => { total += studentCounts.byFaculty.get(id) ?? 0; });
    sel.groupIds.forEach(id => { total += studentCounts.byGroup.get(id) ?? 0; });
    sel.roles.forEach(r => { total += roleCounts.get(r) ?? 0; });
    return total;
  }

  const facultyName = (id: string | null) => id ? faculties.find(f => f.id === id)?.name_tg ?? null : null;
  const groupName = (id: string | null) => id ? groups.find(g => g.id === id)?.name ?? null : null;
  const nameFor = (uid: string | null) => {
    if (!uid) return "—";
    const p = authorProfiles.find(x => x.user_id === uid);
    return p ? (`${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || "—") : "—";
  };
  const primaryRoleFor = (uid: string | null): AppRole | null => {
    if (!uid) return null;
    const roles = authorRoles.filter(r => r.user_id === uid).map(r => r.role);
    for (const r of ROLE_PRIORITY) if (roles.includes(r)) return r;
    return roles[0] ?? null;
  };

  const now = Date.now();

  /* ── Кампания: якчанд қатори announcements бо як campaign_id → як корти feed ── */
  const feed: FeedItem[] = useMemo(() => {
    const byCampaign = new Map<string, AnnouncementRow[]>();
    const solo: AnnouncementRow[] = [];
    announcements.forEach(a => {
      if (a.campaign_id) { const arr = byCampaign.get(a.campaign_id) ?? []; arr.push(a); byCampaign.set(a.campaign_id, arr); }
      else solo.push(a);
    });

    const annItems: FeedItem[] = [
      ...solo.map(a => [a]),
      ...[...byCampaign.values()],
    ].map(group => {
      const a = group[0];
      const role = primaryRoleFor(a.author_id);
      const readRows = reads.filter(r => group.some(g => g.id === r.announcement_id));
      return {
        kind: "announcement" as const, id: a.id, campaignId: a.campaign_id, title: a.title, body: a.body, createdAt: a.created_at,
        authorId: a.author_id, structure: structureForRole(role), authorName: nameFor(a.author_id), authorRole: role,
        category: a.category, priority: a.priority,
        audienceChips: group.map(g => {
          if (g.audience === "faculty") return facultyName(g.faculty_id) ?? "Факултет";
          if (g.audience === "group") return groupName(g.group_id) ?? "Гурӯҳ";
          if (g.audience === "role") return g.target_role ? ROLE_LABEL[g.target_role as AppRole] ?? g.target_role : "Нақш";
          return AUDIENCE_LABEL[g.audience] ?? g.audience;
        }),
        facultyNames: group.map(g => facultyName(g.faculty_id)).filter((x): x is string => !!x),
        groupNames: group.map(g => groupName(g.group_id)).filter((x): x is string => !!x),
        targetRoleLabels: group.map(g => g.target_role ? ROLE_LABEL[g.target_role as AppRole] ?? g.target_role : null).filter((x): x is string => !!x),
        isPinned: group.some(g => g.is_pinned), isExpired: !!a.expires_at && new Date(a.expires_at) < new Date(now),
        isUpcoming: false, isScheduled: !a.is_published && !!a.published_at && new Date(a.published_at) > new Date(now),
        isArchived: !!a.archived_at, requiresAck: group.some(g => g.requires_ack),
        eventType: null, attachmentUrl: a.attachment_url, attachmentName: a.attachment_name,
        readCount: readRows.length, ackCount: readRows.filter(r => r.acknowledged_at).length,
        memberIds: group.map(g => g.id),
        raw: a,
      };
    });

    const evItems: FeedItem[] = events.map(e => {
      const role = primaryRoleFor(e.created_by);
      return {
        kind: "event" as const, id: e.id, campaignId: null, title: e.title, body: e.description ?? "", createdAt: e.created_at,
        authorId: e.created_by, structure: structureForRole(role), authorName: nameFor(e.created_by), authorRole: role,
        category: "event" as Category, priority: "normal" as Priority,
        audienceChips: [], facultyNames: [facultyName(e.faculty_id)].filter((x): x is string => !!x), groupNames: [], targetRoleLabels: [],
        isPinned: false, isExpired: new Date(e.end_at) < new Date(now), isUpcoming: new Date(e.start_at) > new Date(now),
        isScheduled: false, isArchived: false, requiresAck: false,
        eventType: e.type, attachmentUrl: null, attachmentName: null,
        readCount: 0, ackCount: 0, memberIds: [e.id],
        raw: e,
      };
    });

    return [...annItems, ...evItems].sort((x, y) => y.createdAt.localeCompare(x.createdAt));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [announcements, events, authorProfiles, authorRoles, faculties, groups, reads, now]);

  const structureCounts = useMemo(() => {
    const m = new Map<StructureKey, number>();
    feed.forEach(f => m.set(f.structure, (m.get(f.structure) ?? 0) + 1));
    return m;
  }, [feed]);

  /* ── Кампания сохтан: якчанд қатор бо як campaign_id, ҳар яке барои як ҳадаф ── */
  const createCampaign = useMutation({
    mutationFn: async (payload: {
      title: string; body: string; category: Category; priority: Priority;
      targets: { audience: string; faculty_id?: string | null; group_id?: string | null; target_role?: string | null }[];
      is_pinned: boolean; expires_at: string | null; published_at: string | null; is_published: boolean;
      requires_ack: boolean; attachment_url: string | null; attachment_name: string | null;
    }) => {
      const campaign_id = payload.targets.length > 1 ? crypto.randomUUID() : null;
      const rows = payload.targets.map(t => ({
        title: payload.title, body: payload.body, category: payload.category, priority: payload.priority,
        audience: t.audience, faculty_id: t.faculty_id ?? null, group_id: t.group_id ?? null, target_role: t.target_role ?? null,
        is_pinned: payload.is_pinned, expires_at: payload.expires_at, published_at: payload.published_at, is_published: payload.is_published,
        requires_ack: payload.requires_ack, attachment_url: payload.attachment_url, attachment_name: payload.attachment_name,
        campaign_id, author_id: user!.id,
      }));
      let { data, error } = await supabase.from("announcements").insert(rows as never).select("id");
      if (error && isMissingColumnError(error)) {
        // Миграцияи 20260714000002 ҳанӯз татбиқ нашудааст — то он вақт бо
        // сутунҳои асосии announcements нашр мекунем, то кори Ректор
        // талаф нашавад (category/priority/campaign_id/замима/тасдиқ
        // пас аз татбиқи миграция дубора дастрас мешаванд).
        const legacyRows = payload.targets.map(t => ({
          title: payload.title, body: payload.body, audience: t.audience,
          faculty_id: t.faculty_id ?? null, group_id: t.group_id ?? null, target_role: t.target_role ?? null,
          is_pinned: payload.is_pinned, expires_at: payload.expires_at, is_published: payload.is_published,
          author_id: user!.id,
        }));
        ({ data, error } = await supabase.from("announcements").insert(legacyRows as never).select("id"));
      }
      if (error) throw error;
      await logAudit({ action: payload.is_published ? "publish" : "schedule", resource_type: "announcement", resource_id: campaign_id ?? (data as { id: string }[])?.[0]?.id, details: { title: payload.title, targets: payload.targets.length, category: payload.category } });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comm-announcements"] }),
  });

  const updateAnnouncement = useMutation({
    mutationFn: async ({ ids, payload }: { ids: string[]; payload: Record<string, unknown> }) => {
      const { error } = await supabase.from("announcements").update(payload as never).in("id", ids);
      if (error) throw error;
      await logAudit({ action: "update", resource_type: "announcement", resource_id: ids[0], details: payload });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comm-announcements"] }),
  });
  const archiveAnnouncement = useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await supabase.from("announcements").update({ archived_at: new Date().toISOString(), is_pinned: false } as never).in("id", ids);
      if (error) throw error;
      await logAudit({ action: "archive", resource_type: "announcement", resource_id: ids[0] });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comm-announcements"] }),
  });
  const restoreAnnouncement = useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await supabase.from("announcements").update({ archived_at: null } as never).in("id", ids);
      if (error) throw error;
      await logAudit({ action: "restore", resource_type: "announcement", resource_id: ids[0] });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comm-announcements"] }),
  });
  const deleteAnnouncement = useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await supabase.from("announcements").delete().in("id", ids);
      if (error) throw error;
      await logAudit({ action: "delete", resource_type: "announcement", resource_id: ids[0] });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comm-announcements"] }),
  });

  const createEvent = useMutation({
    mutationFn: async (payload: { title: string; description: string | null; type: string; start_at: string; end_at: string; all_day: boolean; location: string | null; faculty_id: string | null; group_id: string | null }) => {
      const { data, error } = await fromTable("calendar_events").insert({ ...payload, created_by: user!.id }).select("id").single();
      if (error) throw error;
      await logAudit({ action: "create", resource_type: "calendar_event", resource_id: (data as { id: string })?.id, details: { title: payload.title } });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comm-events"] }),
  });
  const deleteEvent = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await fromTable("calendar_events").delete().eq("id", id);
      if (error) throw error;
      await logAudit({ action: "delete", resource_type: "calendar_event", resource_id: id });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comm-events"] }),
  });

  /* ── Таърих/Audit ── */
  const { data: auditHistory = [] } = useQuery({
    queryKey: ["comm-audit"],
    queryFn: async () => {
      const { data, error } = await supabase.from("audit_logs").select("id, actor_id, action, entity_type, entity_id, new_values, created_at")
        .in("entity_type", ["announcement", "calendar_event"]).order("created_at", { ascending: false }).limit(200);
      if (error) return [];
      return data ?? [];
    },
  });

  return {
    isLoading: annLoading || evLoading,
    feed, structureCounts, faculties, groups,
    estimateRecipients, studentTotal: studentCounts.total, teacherCount, staffCount, parentCount,
    createCampaign, updateAnnouncement, archiveAnnouncement, restoreAnnouncement, deleteAnnouncement,
    createEvent, deleteEvent, auditHistory, nameFor,
    currentUserId: user?.id ?? null,
  };
}
