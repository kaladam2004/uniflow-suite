import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { DocumentItem } from "./shared";

interface ProfileLite { first_name: string | null; last_name: string | null }
function fullName(p: ProfileLite | null | undefined): string {
  return p ? (`${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || "—") : "—";
}
const ORDER_TYPE_LABEL: Record<string, string> = {
  enroll: "Қабул", expel: "Хориҷкунӣ", academic_leave: "Рухсатии академӣ",
  reinstate: "Барқарорсозӣ", transfer: "Интиқол", graduate: "Хатм", other: "Дигар",
};

/** Ҳамаи 7 манбаи ҳуҷҷат — параллел, барои "Ҳамаи ҳуҷҷатҳо" ва "Дар интизори қарори ман". */
export function useAllDocuments() {
  const orders = useQuery({
    queryKey: ["docs-orders"],
    queryFn: async () => {
      const { data } = await supabase.from("student_orders")
        .select("id, order_number, order_type, status, created_at, student:students(student_id_number, profile:profiles(first_name,last_name), faculty:faculties(name_tg))")
        .is("deleted_at", null).order("created_at", { ascending: false }).limit(300);
      return (data ?? []) as unknown as { id: string; order_number: string | null; order_type: string; status: string; created_at: string; student: { student_id_number: string; profile: ProfileLite | null; faculty: { name_tg: string } | null } | null }[];
    },
  });

  const syllabi = useQuery({
    queryKey: ["docs-syllabi"],
    queryFn: async () => {
      // teacher_loads.teacher_id надорад FK ба profiles (танҳо конвенсия), пас
      // PostgREST наметавонад мустақим embed кунад — алоҳида merge мекунем.
      const { data: rows } = await supabase.from("syllabi")
        .select("id, status, created_at, subject:subjects(name_tg), group:groups(name), teacher_load:teacher_loads(teacher_id)")
        .is("deleted_at", null).order("created_at", { ascending: false }).limit(300);
      const list = (rows ?? []) as unknown as { id: string; status: string; created_at: string; subject: { name_tg: string } | null; group: { name: string } | null; teacher_load: { teacher_id: string } | null }[];
      const teacherIds = [...new Set(list.map(r => r.teacher_load?.teacher_id).filter((x): x is string => !!x))];
      let profiles: (ProfileLite & { user_id: string })[] = [];
      if (teacherIds.length) {
        const { data } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", teacherIds);
        profiles = (data ?? []) as (ProfileLite & { user_id: string })[];
      }
      return list.map(r => ({ ...r, teacherProfile: profiles.find(p => p.user_id === r.teacher_load?.teacher_id) ?? null }));
    },
  });

  const dorms = useQuery({
    queryKey: ["docs-dorms"],
    queryFn: async () => {
      const { data } = await supabase.from("dorm_applications")
        .select("id, status, reason, created_at, student:students(student_id_number, profile:profiles(first_name,last_name), faculty:faculties(name_tg))")
        .is("deleted_at", null).order("created_at", { ascending: false }).limit(300);
      return (data ?? []) as unknown as { id: string; status: string; reason: string | null; created_at: string; student: { student_id_number: string; profile: ProfileLite | null; faculty: { name_tg: string } | null } | null }[];
    },
  });

  const books = useQuery({
    queryKey: ["docs-books"],
    queryFn: async () => {
      // teacher_id ишора ба auth.users мекунад, на ба profiles — PostgREST
      // наметавонад мустақим embed кунад, аз ин рӯ алоҳида merge мекунем.
      const { data: rows } = await supabase.from("teacher_book_submissions")
        .select("id, title, author, status, created_at, teacher_id")
        .order("created_at", { ascending: false }).limit(300);
      const list = (rows ?? []) as unknown as { id: string; title: string | null; author: string | null; status: string; created_at: string; teacher_id: string | null }[];
      const ids = [...new Set(list.map(r => r.teacher_id).filter((x): x is string => !!x))];
      let profiles: (ProfileLite & { user_id: string })[] = [];
      if (ids.length) {
        const { data } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", ids);
        profiles = (data ?? []) as (ProfileLite & { user_id: string })[];
      }
      return list.map(r => ({ ...r, teacher: profiles.find(p => p.user_id === r.teacher_id) ?? null }));
    },
  });

  const curricula = useQuery({
    queryKey: ["docs-curricula"],
    queryFn: async () => {
      const { data } = await supabase.from("curriculum_plans")
        .select("id, name, course, admission_year, status, created_at, faculty:faculties(name_tg)")
        .is("deleted_at", null).order("created_at", { ascending: false }).limit(300);
      return (data ?? []) as unknown as { id: string; name: string; course: number; admission_year: number; status: string; created_at: string; faculty: { name_tg: string } | null }[];
    },
  });

  const contracts = useQuery({
    queryKey: ["docs-contracts"],
    queryFn: async () => {
      const { data } = await supabase.from("student_contracts")
        .select("id, contract_number, amount, status, created_at, student:students(student_id_number, profile:profiles(first_name,last_name), faculty:faculties(name_tg))")
        .is("deleted_at", null).order("created_at", { ascending: false }).limit(300);
      return (data ?? []) as unknown as { id: string; contract_number: string | null; amount: number | null; status: string; created_at: string; student: { student_id_number: string; profile: ProfileLite | null; faculty: { name_tg: string } | null } | null }[];
    },
  });

  const announcements = useQuery({
    queryKey: ["docs-announcements"],
    queryFn: async () => {
      const { data } = await supabase.from("announcements")
        .select("id, title, is_published, created_at, faculty:faculties(name_tg)")
        .is("deleted_at", null).order("created_at", { ascending: false }).limit(300);
      return (data ?? []) as unknown as { id: string; title: string; is_published: boolean; created_at: string; faculty: { name_tg: string } | null }[];
    },
  });

  const isLoading = orders.isLoading || syllabi.isLoading || dorms.isLoading || books.isLoading || curricula.isLoading || contracts.isLoading || announcements.isLoading;

  const items: DocumentItem[] = [
    ...(orders.data ?? []).map(r => ({
      id: r.id, type: "order" as const,
      title: `${ORDER_TYPE_LABEL[r.order_type] ?? r.order_type}${r.order_number ? ` №${r.order_number}` : ""}`,
      subtitle: fullName(r.student?.profile) + (r.student?.student_id_number ? ` · ${r.student.student_id_number}` : ""),
      status: r.status, facultyName: r.student?.faculty?.name_tg ?? null, createdAt: r.created_at, raw: r as Record<string, unknown>,
    })),
    ...(syllabi.data ?? []).map(r => ({
      id: r.id, type: "syllabus" as const,
      title: r.subject?.name_tg ?? "Силлабус",
      subtitle: fullName(r.teacherProfile) + (r.group?.name ? ` · ${r.group.name}` : ""),
      status: r.status, facultyName: null, createdAt: r.created_at, raw: r as Record<string, unknown>,
    })),
    ...(dorms.data ?? []).map(r => ({
      id: r.id, type: "dorm_application" as const,
      title: `Аризаи хобгоҳ — ${fullName(r.student?.profile)}`,
      subtitle: r.student?.student_id_number ?? "—",
      status: r.status, facultyName: r.student?.faculty?.name_tg ?? null, createdAt: r.created_at, raw: r as Record<string, unknown>,
    })),
    ...(books.data ?? []).map(r => ({
      id: r.id, type: "book_submission" as const,
      title: r.title ?? "Китоб",
      subtitle: fullName(r.teacher) || (r.author ?? "—"),
      status: r.status, facultyName: null, createdAt: r.created_at, raw: r as Record<string, unknown>,
    })),
    ...(curricula.data ?? []).map(r => ({
      id: r.id, type: "curriculum_plan" as const,
      title: `${r.name} — курси ${r.course}`,
      subtitle: `Соли қабул ${r.admission_year}`,
      status: r.status, facultyName: r.faculty?.name_tg ?? null, createdAt: r.created_at, raw: r as Record<string, unknown>,
    })),
    ...(contracts.data ?? []).map(r => ({
      id: r.id, type: "contract" as const,
      title: `Шартнома${r.contract_number ? ` №${r.contract_number}` : ""}`,
      subtitle: fullName(r.student?.profile) + (r.amount ? ` · ${Number(r.amount).toLocaleString("tg-TJ")} TJS` : ""),
      status: r.status, facultyName: r.student?.faculty?.name_tg ?? null, createdAt: r.created_at, raw: r as Record<string, unknown>,
    })),
    ...(announcements.data ?? []).map(r => ({
      id: r.id, type: "announcement" as const,
      title: r.title,
      subtitle: r.faculty?.name_tg ?? "Умумидонишгоҳӣ",
      status: r.is_published ? "published" : "draft", facultyName: r.faculty?.name_tg ?? null, createdAt: r.created_at, raw: r as Record<string, unknown>,
    })),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return { items, isLoading, refetchAll: () => { orders.refetch(); syllabi.refetch(); dorms.refetch(); books.refetch(); curricula.refetch(); contracts.refetch(); announcements.refetch(); } };
}
