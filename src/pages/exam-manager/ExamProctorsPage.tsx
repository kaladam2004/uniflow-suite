import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SmartBadge } from "@/components/smart";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  Users, Search, GraduationCap, Calendar, ShieldCheck, Building2,
  ChevronRight, Filter, UserCheck, Clock, Layers, ArrowUpRight
} from "lucide-react";
import { format } from "date-fns";
import { initials } from "@/lib/utils";

export default function ExamProctorsPage() {
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [examSearch, setExamSearch] = useState("");

  const { data: teachers = [], isLoading: loadingTeachers } = useQuery({
    queryKey: ["proctor-teachers"],
    queryFn: async () => {
      const { data: roleRows } = await supabase
        .from("user_roles")
        .select("user_id, department_id")
        .eq("role", "teacher")
        .is("revoked_at", null);
      const userIds = [...new Set((roleRows ?? []).map((r: any) => r.user_id).filter(Boolean))];
      if (!userIds.length) return [];

      const deptMap = new Map((roleRows ?? []).map((r: any) => [r.user_id, r.department_id]));

      const [profilesRes, tpRes] = await Promise.all([
        supabase.from("profiles").select("user_id, first_name, last_name, email").in("user_id", userIds),
        supabase.from("teacher_profiles").select("user_id, position, academic_degree, is_full_time").in("user_id", userIds).is("deleted_at", null),
      ]);

      const profilesMap = new Map((profilesRes.data ?? []).map((p: any) => [p.user_id, p]));
      const tpMap = new Map((tpRes.data ?? []).map((t: any) => [t.user_id, t]));

      return userIds.map(uid => ({
        user_id: uid,
        profile: profilesMap.get(uid) ?? null,
        tp: tpMap.get(uid) ?? null,
        department_id: deptMap.get(uid) ?? null,
      }));
    },
  });

  const { data: departments = [] } = useQuery({
    queryKey: ["departments-select"],
    queryFn: async () => {
      const { data } = await supabase.from("departments").select("id, name_tg").is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });

  const { data: upcomingExams = [], isLoading: loadingExams } = useQuery({
    queryKey: ["upcoming-exams-proctors"],
    queryFn: async () => {
      const today = new Date().toISOString().split("T")[0];
      const { data } = await supabase
        .from("exams")
        .select("id, title, exam_date, start_time, end_time, location, session, status, max_score, group:groups(name), subject:subjects(name_tg)")
        .gte("exam_date", today)
        .in("status", ["scheduled", "active"])
        .order("exam_date", { ascending: true })
        .limit(30);
      return data ?? [];
    },
  });

  const SESSION_LABELS: Record<string, string> = {
    regular: "Асосӣ",
    retake1: "Такрорӣ-1",
    retake2: "Такрорӣ-2",
    commission: "Комиссия",
  };

  const filteredTeachers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teachers.filter((t) => {
      const name = `${t.profile?.last_name ?? ""} ${t.profile?.first_name ?? ""}`.toLowerCase();
      const pos = (t.tp?.position ?? "").toLowerCase();
      const matchSearch = !q || name.includes(q) || pos.includes(q);
      const matchDept = deptFilter === "all" || t.department_id === deptFilter;
      return matchSearch && matchDept;
    });
  }, [teachers, search, deptFilter]);

  const filteredExams = useMemo(() => {
    const q = examSearch.trim().toLowerCase();
    if (!q) return upcomingExams;
    return (upcomingExams as any[]).filter((e) =>
      (e.title ?? "").toLowerCase().includes(q) ||
      (e.subject?.name_tg ?? "").toLowerCase().includes(q) ||
      (e.group?.name ?? "").toLowerCase().includes(q)
    );
  }, [upcomingExams, examSearch]);

  const stats = [
    { label: "НАЗОРАТЧИЁН", value: teachers.length, icon: Users, color: "blue", sub: "Омодаанд" },
    { label: "ИМТИҲОНҲОИ НАВ", value: upcomingExams.length, icon: Calendar, color: "violet", sub: "Оянда" },
    { label: "КАФЕДРАҲО", value: departments.length, icon: Building2, color: "emerald", sub: "Ҳамагӣ" },
    { label: "ҲОЗИРӢ 100%", value: teachers.filter((t) => t.tp?.is_full_time).length, icon: ShieldCheck, color: "rose", sub: "Штат" },
  ];

  return (
    <div className="space-y-10 pb-20 animate-in fade-in duration-700">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-1 w-10 bg-primary rounded-full" />
            <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">Идораи имтиҳонот</span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">
            Назоратчиёни имтиҳонот
          </h1>
          <p className="text-slate-400 font-bold text-lg">
            Рӯйхати омӯзгоронe, ки ҳамчун назоратчӣ таъин мешаванд
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
            <PremiumCard className="p-6 h-44 flex flex-col justify-between group hover:shadow-2xl transition-all border-none">
              <div className="flex justify-between items-start">
                <div className={cn(
                  "w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg transition-transform group-hover:scale-110 duration-500",
                  s.color === "blue" ? "bg-blue-50 text-blue-600 shadow-blue-100" :
                  s.color === "violet" ? "bg-violet-50 text-violet-600 shadow-violet-100" :
                  s.color === "emerald" ? "bg-emerald-50 text-emerald-600 shadow-emerald-100" :
                  "bg-rose-50 text-rose-600 shadow-rose-100"
                )}>
                  <s.icon className="h-6 w-6" />
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-200 group-hover:text-slate-400 transition-colors" />
              </div>
              <div>
                <h3 className="text-4xl font-black text-slate-900 leading-none">{s.value}</h3>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{s.label}</span>
                  <span className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter">{s.sub}</span>
                </div>
              </div>
            </PremiumCard>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Teachers list */}
        <div className="lg:col-span-2">
          <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
            <div className="p-6 border-b bg-white/50 backdrop-blur-sm">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                    <UserCheck className="h-5 w-5" />
                  </div>
                  <h3 className="text-xl font-black tracking-tight">Рӯйхати назоратчиён</h3>
                </div>
                <Badge className="bg-primary text-white rounded-lg font-black px-3 py-1">
                  {filteredTeachers.length} нафар
                </Badge>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 mt-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    className="pl-9 h-10 rounded-xl border-slate-200"
                    placeholder="Ҷустуҷӯ бо ном ё вазифа..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <Select value={deptFilter} onValueChange={setDeptFilter}>
                  <SelectTrigger className="w-full sm:w-[220px] h-10 rounded-xl border-slate-200">
                    <Filter className="h-4 w-4 mr-2 text-slate-400" />
                    <SelectValue placeholder="Кафедра" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Ҳамаи кафедраҳо</SelectItem>
                    {(departments as any[]).map((d) => (
                      <SelectItem key={d.id} value={d.id}>{d.name_tg}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
              {loadingTeachers ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-4 p-5">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 animate-pulse" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-slate-100 rounded animate-pulse w-2/3" />
                      <div className="h-3 bg-slate-100 rounded animate-pulse w-1/3" />
                    </div>
                  </div>
                ))
              ) : filteredTeachers.length === 0 ? (
                <div className="p-16 text-center">
                  <Users className="h-12 w-12 text-slate-200 mx-auto mb-4" />
                  <p className="text-slate-400 font-bold">Назоратчӣ ёфт нашуд</p>
                </div>
              ) : (
                filteredTeachers.map((t) => (
                  <div
                    key={t.user_id}
                    className="flex items-center justify-between p-5 hover:bg-slate-50 transition-colors group"
                  >
                    <div className="flex items-center gap-4">
                      <Avatar className="h-10 w-10 border-2 border-white shadow-sm">
                        <AvatarFallback className="bg-primary/10 text-primary font-black text-xs">
                          {initials(t.profile?.first_name, t.profile?.last_name)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-bold text-slate-900 text-sm">
                          {t.profile?.last_name} {t.profile?.first_name}
                        </p>
                        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                          {t.tp?.position ?? "Омӯзгор"}
                          {t.tp?.academic_degree ? ` · ${t.tp.academic_degree}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <SmartBadge
                        variant={t.tp?.is_full_time ? "success" : "neutral"}
                        className="text-[10px]"
                      >
                        {t.tp?.is_full_time ? "Штат" : "Ширкатӣ"}
                      </SmartBadge>
                      <ChevronRight className="h-4 w-4 text-slate-200 group-hover:text-primary transition-colors" />
                    </div>
                  </div>
                ))
              )}
            </div>
          </PremiumCard>
        </div>

        {/* Upcoming exams needing proctors */}
        <div>
          <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
            <div className="p-6 border-b bg-white/50 backdrop-blur-sm">
              <div className="flex items-center gap-4 mb-4">
                <div className="w-10 h-10 rounded-xl bg-violet-500 text-white flex items-center justify-center shadow-lg shadow-violet-500/20">
                  <Layers className="h-5 w-5" />
                </div>
                <h3 className="text-xl font-black tracking-tight">Имтиҳонҳои наздик</h3>
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  className="pl-9 h-10 rounded-xl border-slate-200"
                  placeholder="Ҷустуҷӯи имтиҳон..."
                  value={examSearch}
                  onChange={(e) => setExamSearch(e.target.value)}
                />
              </div>
            </div>
            <div className="divide-y divide-slate-100 max-h-[480px] overflow-y-auto">
              {loadingExams ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="p-4 space-y-2">
                    <div className="h-4 bg-slate-100 rounded animate-pulse w-3/4" />
                    <div className="h-3 bg-slate-100 rounded animate-pulse w-1/2" />
                  </div>
                ))
              ) : filteredExams.length === 0 ? (
                <div className="p-12 text-center">
                  <Calendar className="h-10 w-10 text-slate-200 mx-auto mb-3" />
                  <p className="text-slate-400 font-bold text-sm">Имтиҳон нест</p>
                </div>
              ) : (
                (filteredExams as any[]).map((exam) => (
                  <div key={exam.id} className="p-4 hover:bg-slate-50 transition-colors">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <p className="font-bold text-slate-900 text-sm leading-tight">{exam.subject?.name_tg ?? exam.title}</p>
                      <SmartBadge
                        variant={exam.session === "regular" ? "violet" : exam.session === "retake1" ? "info" : "warn"}
                        className="text-[10px]"
                      >
                        {SESSION_LABELS[exam.session] ?? exam.session}
                      </SmartBadge>
                    </div>
                    <div className="flex items-center gap-4 text-[11px] font-bold text-slate-400 uppercase">
                      <span className="flex items-center gap-1">
                        <GraduationCap className="h-3 w-3" />
                        {exam.group?.name ?? "—"}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {exam.start_time?.slice(0, 5)} – {exam.end_time?.slice(0, 5)}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1 text-[11px] font-black text-primary">
                      <Calendar className="h-3 w-3" />
                      {format(new Date(exam.exam_date), "dd.MM.yyyy")}
                      {exam.location && (
                        <span className="text-slate-400 font-bold ml-2">· {exam.location}</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </PremiumCard>
        </div>
      </div>
    </div>
  );
}
