import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export type ParentChild = {
  id: string;
  student_id_number: string | null;
  course: number | null;
  status: string | null;
  group_id: string | null;
  faculty_id: string | null;
  gpa: number | null;
  profile?: { first_name: string | null; last_name: string | null; avatar_url: string | null } | null;
  group?: { name: string; code: string | null } | null;
  faculty?: { name_tg: string } | null;
};

// Stable reference so `children` doesn't become a new [] on every render while
// childrenQuery.data is still undefined — pages that depend on `children`
// inside a useEffect (e.g. ParentSchedulePage) would otherwise re-fire that
// effect every render, which loops forever for any parent with zero linked
// children (childrenQuery never gets enabled, so .data never resolves).
const EMPTY_CHILDREN: ParentChild[] = [];

/**
 * parent_students.parent_id references parent_profiles.id — NOT
 * auth.users.id and NOT profiles.id. Every parent page must resolve this
 * id first; querying parent_students directly with user.id silently
 * returns nothing (this was the actual bug behind "no children shown" for
 * every parent account before 2026-08-24).
 */
export function useParentProfileId() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["parent-profile-id", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("parent_profiles").select("id").eq("user_id", user!.id).maybeSingle();
      return data?.id ?? null;
    },
  });
}

export function useParentChildren() {
  const { data: parentProfileId, isLoading: ppLoading } = useParentProfileId();

  const linksQuery = useQuery({
    queryKey: ["parent-student-links", parentProfileId],
    enabled: !!parentProfileId,
    queryFn: async () => {
      const { data } = await supabase.from("parent_students").select("student_id, is_primary").eq("parent_id", parentProfileId!);
      return data ?? [];
    },
  });

  const studentIds = (linksQuery.data ?? []).map((l) => l.student_id);

  const childrenQuery = useQuery({
    queryKey: ["parent-children", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select(`
          id, student_id_number, course, status, group_id, faculty_id, gpa,
          profile:profiles!students_profile_fkey(first_name, last_name, avatar_url),
          group:groups(name, code),
          faculty:faculties(name_tg)
        `)
        .in("id", studentIds)
        .is("deleted_at", null);
      return (data ?? []) as ParentChild[];
    },
  });

  return {
    parentProfileId,
    studentIds,
    children: childrenQuery.data ?? EMPTY_CHILDREN,
    loading: ppLoading || linksQuery.isLoading || (studentIds.length > 0 && childrenQuery.isLoading),
  };
}

export const childName = (c: ParentChild | undefined | null) =>
  c ? `${c.profile?.last_name ?? ""} ${c.profile?.first_name ?? ""}`.trim() || "—" : "—";

export const childInitials = (c: ParentChild | undefined | null) =>
  [c?.profile?.first_name?.[0], c?.profile?.last_name?.[0]].filter(Boolean).join("").toUpperCase() || "?";
