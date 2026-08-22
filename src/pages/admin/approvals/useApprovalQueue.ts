import { useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Item, ORDER_TYPE, fullName, makeItem } from "./shared";

interface ProfileLite { user_id: string; first_name: string | null; last_name: string | null }
interface SyllabusRow { id: string; status: string; created_at: string; review_notes: string | null; subject: { name_tg: string } | null; group: { name: string } | null; teacher_load: { teacher_id: string } | null }
interface OrderRow { id: string; order_number: string | null; order_type: string; status: string; created_at: string; student: { student_id_number: string; profile: { first_name: string | null; last_name: string | null } | null; faculty: { name_tg: string } | null } | null }
interface DormRow { id: string; reason: string | null; status: string; review_notes: string | null; created_at: string; academic_year: { name: string } | null; student: { student_id_number: string; profile: { first_name: string | null; last_name: string | null } | null; faculty: { name_tg: string } | null } | null }
interface BookRow { id: string; title: string | null; author: string | null; description: string | null; status: string; review_notes: string | null; created_at: string; teacher_id: string | null }
interface PlanRow { id: string; name: string; course: number; admission_year: number; total_credits: number; status: string; approved_at: string | null; created_at: string; faculty: { name_tg: string } | null }

/**
 * Панҷ манбаи воқеии "дар интизори қарор" — Super Admin бар ҳамаи онҳо
 * ҳуқуқи воқеии навишт дорад (санҷида шуд бо RLS): student_orders,
 * syllabi, dorm_applications, teacher_book_submissions, curriculum_plans.
 * Танҳо рӯйхат медиҳад — қарор дар AdminDocumentViewerPage гирифта мешавад.
 */
export function useApprovalQueue() {
  const { data: rawSyllabi = [], isLoading: lS, refetch: rS } = useQuery({
    queryKey: ["aoc-syllabi"], staleTime: 30_000,
    queryFn: async () => {
      const { data: rows } = await supabase.from("syllabi")
        .select("id,status,submitted_at,reviewed_at,review_notes,created_at,subject:subjects(name_tg),group:groups(name),teacher_load:teacher_loads(teacher_id)")
        .is("deleted_at", null).order("created_at", { ascending: false }).limit(200);
      const list = (rows ?? []) as unknown as SyllabusRow[];
      const ids = [...new Set(list.map(r => r.teacher_load?.teacher_id).filter((x): x is string => !!x))];
      let profiles: ProfileLite[] = [];
      if (ids.length) {
        const { data } = await supabase.from("profiles").select("user_id,first_name,last_name").in("user_id", ids);
        profiles = (data ?? []) as ProfileLite[];
      }
      return list.map(r => ({ ...r, teacher: profiles.find(p => p.user_id === r.teacher_load?.teacher_id) ?? null }));
    },
  });

  const { data: rawOrders = [], isLoading: lO, refetch: rO } = useQuery({
    queryKey: ["aoc-orders"], staleTime: 30_000,
    queryFn: async () => {
      const { data } = await supabase.from("student_orders")
        .select("id,order_number,order_type,order_date,effective_date,reason,status,created_at,student:students(student_id_number,profile:profiles!students_profile_fkey(first_name,last_name),faculty:faculties(name_tg))")
        .is("deleted_at", null).order("created_at", { ascending: false }).limit(200);
      return (data ?? []) as unknown as OrderRow[];
    },
  });

  const { data: rawDorms = [], isLoading: lD, refetch: rD } = useQuery({
    queryKey: ["aoc-dorms"], staleTime: 30_000,
    queryFn: async () => {
      const { data } = await supabase.from("dorm_applications")
        .select("id,reason,status,review_notes,reviewed_at,created_at,academic_year:academic_years(name),student:students(student_id_number,profile:profiles!students_profile_fkey(first_name,last_name),faculty:faculties(name_tg))")
        .is("deleted_at", null).order("created_at", { ascending: false }).limit(200);
      return (data ?? []) as unknown as DormRow[];
    },
  });

  const { data: rawBooks = [], isLoading: lB, refetch: rB } = useQuery({
    queryKey: ["aoc-books"], staleTime: 30_000,
    queryFn: async () => {
      const { data: rows } = await supabase.from("teacher_book_submissions")
        .select("id,title,author,description,status,review_notes,reviewed_at,created_at,teacher_id")
        .order("created_at", { ascending: false }).limit(200);
      const list = (rows ?? []) as unknown as BookRow[];
      const ids = [...new Set(list.map(r => r.teacher_id).filter((x): x is string => !!x))];
      let profiles: ProfileLite[] = [];
      if (ids.length) {
        const { data } = await supabase.from("profiles").select("user_id,first_name,last_name").in("user_id", ids);
        profiles = (data ?? []) as ProfileLite[];
      }
      return list.map(r => ({ ...r, teacher: profiles.find(p => p.user_id === r.teacher_id) ?? null }));
    },
  });

  const { data: rawPlans = [], isLoading: lP, refetch: rP } = useQuery({
    queryKey: ["aoc-plans"], staleTime: 30_000,
    queryFn: async () => {
      const { data } = await supabase.from("curriculum_plans")
        .select("id,name,course,admission_year,total_credits,status,approved_at,created_at,faculty:faculties(name_tg)")
        .is("deleted_at", null).order("created_at", { ascending: false }).limit(200);
      return (data ?? []) as unknown as PlanRow[];
    },
  });

  const isLoading = lS || lO || lD || lB || lP;
  const refetchAll = () => { rS(); rO(); rD(); rB(); rP(); };

  const allItems = useMemo<Item[]>(() => {
    const out: Item[] = [];

    for (const r of rawSyllabi) {
      out.push(makeItem(
        r.id, "syllabi",
        r.subject?.name_tg ?? "Силлабус",
        r.teacher ? fullName(r.teacher) : "—",
        null, r.group?.name ?? null,
        r.status, r.created_at, r.review_notes, r as unknown as Record<string, unknown>,
      ));
    }

    for (const r of rawOrders) {
      const p = r.student?.profile;
      out.push(makeItem(
        r.id, "student_orders",
        `${ORDER_TYPE[r.order_type] ?? r.order_type ?? "Фармон"}${r.order_number ? " №" + r.order_number : ""}`,
        fullName(p) || r.student?.student_id_number || "—",
        r.student?.faculty?.name_tg ?? null, null,
        r.status, r.created_at, null, r as unknown as Record<string, unknown>,
      ));
    }

    for (const r of rawDorms) {
      const name = fullName(r.student?.profile) || "—";
      out.push(makeItem(
        r.id, "dorm_applications",
        `Хобгоҳ — ${name}`, name,
        r.student?.faculty?.name_tg ?? null, null,
        r.status, r.created_at, r.review_notes, r as unknown as Record<string, unknown>,
      ));
    }

    for (const r of rawBooks) {
      out.push(makeItem(
        r.id, "teacher_book_submissions",
        r.title ?? "Китоб",
        fullName(r.teacher) || "—",
        null, null,
        r.status, r.created_at, r.review_notes, r as unknown as Record<string, unknown>,
      ));
    }

    for (const r of rawPlans) {
      out.push(makeItem(
        r.id, "curriculum_plans",
        `${r.name} — курси ${r.course}`,
        "Раёсати таълим",
        r.faculty?.name_tg ?? null, null,
        r.status, r.created_at, null, r as unknown as Record<string, unknown>,
      ));
    }

    return out.sort((a, b) => {
      const np = (x: Item) => x.norm === "pending" ? 0 : 1;
      if (np(a) !== np(b)) return np(a) - np(b);
      return b.riskScore - a.riskScore || b.daysWaiting - a.daysWaiting;
    });
  }, [rawSyllabi, rawOrders, rawDorms, rawBooks, rawPlans]);

  return { allItems, isLoading, refetchAll };
}
