import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { calcOccupancyRate } from "@/lib/dormitory";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fromTable(name: string) { return (supabase as any).from(name); }

export interface DormRoomRow {
  id: string; room_number: string; floor: number | null; capacity: number; notes: string | null;
  dormitory_id: string; dormitories: { name: string } | null;
  dorm_beds: { id: string; status: string }[];
}

export interface DormApplicationRow {
  id: string; reason: string | null; status: string; created_at: string; review_notes: string | null;
  preferred_room_type: string | null; desired_start_date: string | null; phone: string | null;
  reviewed_by: string | null; reviewed_at: string | null;
  student: { student_id_number: string; profile: { first_name: string | null; last_name: string | null } | null; group: { name: string } | null } | null;
}

export interface DormAllocationRow {
  id: string; student_id: string; start_date: string;
  student: { student_id_number: string; profile: { first_name: string | null; last_name: string | null } | null; group: { name: string } | null } | null;
  bed: { bed_number: string; room: { room_number: string; dormitory: { name: string } | null } | null } | null;
}

export interface DormApplicationHistoryRow {
  id: string; old_status: string | null; new_status: string; reviewed_by: string | null; review_notes: string | null; changed_at: string;
}

export function useRectorDormitoryData() {
  const { data: rooms = [], isLoading: loadingRooms } = useQuery({
    queryKey: ["rector-dorm-rooms"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_rooms")
        .select(`id, room_number, floor, capacity, notes, dormitory_id, dormitories(name), dorm_beds(id, status)`)
        .order("room_number");
      if (error) throw error;
      return (data ?? []) as unknown as DormRoomRow[];
    },
  });

  const { data: dormitories = [] } = useQuery({
    queryKey: ["rector-dorm-list"],
    queryFn: async () => {
      const { data, error } = await supabase.from("dormitories").select("id, name").eq("is_active", true).is("deleted_at", null).order("name");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: applications = [], isLoading: loadingApplications } = useQuery({
    queryKey: ["rector-dorm-applications"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_applications")
        .select(`
          id, reason, status, created_at, review_notes, preferred_room_type, desired_start_date, phone, reviewed_by, reviewed_at,
          student:students!dorm_applications_student_id_fkey(
            student_id_number, profile:profiles!students_profile_fkey(first_name, last_name), group:groups(name)
          )
        `)
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as DormApplicationRow[];
    },
  });

  const { data: allocations = [], isLoading: loadingAllocations } = useQuery({
    queryKey: ["rector-dorm-allocations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_allocations")
        .select(`
          id, student_id, start_date,
          student:students!dorm_allocations_student_id_fkey(student_id_number, profile:profiles!students_profile_fkey(first_name, last_name), group:groups(name)),
          bed:dorm_beds!dorm_allocations_bed_id_fkey(bed_number, room:dorm_rooms!dorm_beds_room_id_fkey(room_number, dormitory:dormitories!dorm_rooms_dormitory_id_fkey(name)))
        `)
        .eq("is_active", true)
        .order("start_date", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as DormAllocationRow[];
    },
  });

  const allocationIds = allocations.map(a => a.id);
  const { data: paymentLogs = [] } = useQuery({
    queryKey: ["rector-dorm-payment-logs", allocationIds.join(",")],
    enabled: allocationIds.length > 0,
    queryFn: async () => {
      const { data, error } = await fromTable("dorm_payment_logs")
        .select("allocation_id, amount, payment_date")
        .in("allocation_id", allocationIds);
      if (error) return [];
      return (data ?? []) as { allocation_id: string; amount: number; payment_date: string }[];
    },
  });

  const reviewerIds = useMemo(() => [...new Set(applications.map(a => a.reviewed_by).filter(Boolean))] as string[], [applications]);
  const { data: reviewerProfiles = [] } = useQuery({
    queryKey: ["rector-dorm-reviewer-profiles", reviewerIds.join(",")],
    enabled: reviewerIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", reviewerIds);
      return data ?? [];
    },
  });
  const reviewerName = (userId: string | null) => {
    if (!userId) return null;
    const p = reviewerProfiles.find(r => r.user_id === userId);
    return p ? `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || null : null;
  };

  const { data: dormComplaintsCount = 0 } = useQuery({
    queryKey: ["rector-dorm-complaints-count"],
    queryFn: async () => {
      const { count, error } = await fromTable("complaints").select("id", { count: "exact", head: true }).eq("category", "dormitory");
      if (error) return 0;
      return count ?? 0;
    },
  });

  const waitingList = applications.filter(a => a.status === "waitlisted").sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const paidThisMonth = new Set(
    paymentLogs.filter(p => { const d = new Date(p.payment_date); return d.getMonth() === currentMonth && d.getFullYear() === currentYear; }).map(p => p.allocation_id),
  );

  const perDormitorySummary = useMemo(() => {
    const map = new Map<string, { name: string; total: number; occupied: number }>();
    rooms.forEach(r => {
      const name = r.dormitories?.name ?? "—";
      const entry = map.get(r.dormitory_id) ?? { name, total: 0, occupied: 0 };
      entry.total += r.dorm_beds.length;
      entry.occupied += r.dorm_beds.filter(b => b.status === "occupied").length;
      map.set(r.dormitory_id, entry);
    });
    return [...map.entries()].map(([id, v]) => ({ id, ...v, rate: v.total > 0 ? calcOccupancyRate(v.occupied, v.total) : 0 }));
  }, [rooms]);

  return {
    isLoading: loadingRooms || loadingApplications || loadingAllocations,
    rooms, dormitories, applications, allocations, waitingList,
    paidThisMonth, reviewerName, dormComplaintsCount, perDormitorySummary,
  };
}

export function useDormApplicationHistory(applicationId: string | null) {
  return useQuery({
    queryKey: ["rector-dorm-app-history", applicationId],
    enabled: !!applicationId,
    queryFn: async () => {
      const { data, error } = await fromTable("dorm_application_history").select("id, old_status, new_status, reviewed_by, review_notes, changed_at").eq("application_id", applicationId).order("changed_at", { ascending: true });
      if (error) return [];
      return (data ?? []) as DormApplicationHistoryRow[];
    },
  });
}
