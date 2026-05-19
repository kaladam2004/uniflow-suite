import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import * as XLSX from "xlsx";
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle, DialogDescription, DialogFooter
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CalendarDays, Download, Loader2, Filter, Users, Calendar } from "lucide-react";
import { toast } from "sonner";
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth, subDays } from "date-fns";
// removed unused locale import
import { cn } from "@/lib/utils";

interface AttendanceExportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /** Pass null for university-wide (Rector) export */
  facultyId: string | null;
}

export function AttendanceExportDialog({ isOpen, onClose, facultyId }: AttendanceExportDialogProps) {
  const [groupId, setGroupId] = useState<string>("all");
  const [period, setPeriod] = useState<string>("daily");
  const [course, setCourse] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [isExporting, setIsExporting] = useState(false);

  // Fetch groups for filters
  const { data: groups = [] } = useQuery({
    queryKey: ["faculty-groups-for-export", facultyId, course, search],
    enabled: isOpen,
    queryFn: async () => {
      let query = supabase
        .from("groups")
        .select("id, name, course")
        .is("deleted_at", null)
        .order("name");

      if (facultyId) query = query.eq("faculty_id", facultyId);
      if (course !== "all") query = query.eq("course", parseInt(course));
      if (search) query = query.ilike("name", `%${search}%`);

      const { data } = await query;
      return data || [];
    }
  });

  const handleExport = async () => {
    setIsExporting(true);
    try {
      let startDate: Date;
      let endDate: Date = new Date();

      if (period === "daily") {
        startDate = new Date();
        startDate.setHours(0, 0, 0, 0);
      } else if (period === "weekly") {
        startDate = startOfWeek(new Date(), { weekStartsOn: 1 });
        endDate = endOfWeek(new Date(), { weekStartsOn: 1 });
      } else {
        startDate = startOfMonth(new Date());
        endDate = endOfMonth(new Date());
      }

      let query = supabase
        .from("attendance")
        .select(`
          status,
          notes,
          student:students!inner(
            id, faculty_id,
            profile:profiles!students_profile_fkey(first_name, last_name),
            group:groups!inner(id, name)
          ),
          instance:lesson_instances!inner(
            lesson_date,
            lesson:schedule_lessons!inner(
              subject:subjects(name_tg),
              teacher:profiles!schedule_lessons_teacher_id_fkey(first_name, last_name)
            )
          )
        `)
        .gte("instance.lesson_date", format(startDate, "yyyy-MM-dd"))
        .lte("instance.lesson_date", format(endDate, "yyyy-MM-dd"));

      if (facultyId) query = query.eq("student.faculty_id", facultyId);
      if (groupId !== "all") {
        query = query.eq("student.group.id", groupId);
      }

      const { data, error } = await query;
      if (error) throw error;

      if (!data || data.length === 0) {
        toast.error("Маълумот барои ин давра ёфт нашуд");
        return;
      }

      const exportData = data.map((item: any) => ({
        "Сана": item.instance?.lesson_date
          ? format(new Date(item.instance.lesson_date), "dd.MM.yyyy")
          : "—",
        "Гурӯҳ": item.student?.group?.name ?? "—",
        "Донишҷӯ": `${item.student?.profile?.last_name ?? ""} ${item.student?.profile?.first_name ?? ""}`.trim() || "—",
        "Фан": item.instance?.lesson?.subject?.name_tg ?? "—",
        "Омӯзгор": `${item.instance?.lesson?.teacher?.last_name ?? ""} ${item.instance?.lesson?.teacher?.first_name ?? ""}`.trim() || "—",
        "Ҳолат": item.status === "present" ? "Иштирок" : item.status === "absent" ? "Ғоиб" : "Сабабнок",
        "Қайдҳо": item.notes || "—",
      }));

      const ws = XLSX.utils.json_to_sheet(exportData);
      ws["!cols"] = [{ wch: 12 }, { wch: 14 }, { wch: 28 }, { wch: 30 }, { wch: 28 }, { wch: 12 }, { wch: 24 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Давомот");

      const fileName = `davomot_${period}_${groupId === "all" ? "hama" : groupId}_${format(new Date(), "yyyyMMdd")}`;
      XLSX.writeFile(wb, `${fileName}.xlsx`);

      toast.success("Гузориши давомот омода шуд");
      onClose();
    } catch (error) {
      console.error(error);
      toast.error("Хатогӣ ҳангоми содирот");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px] rounded-[32px] border-none shadow-2xl bg-white/95 backdrop-blur-xl">
        <DialogHeader>
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4 shadow-inner">
            <CalendarDays className="h-6 w-6" />
          </div>
          <DialogTitle className="text-2xl font-black text-slate-900 tracking-tight">Гузориши давомот</DialogTitle>
          <DialogDescription className="text-slate-400 font-medium">
            Давра ва гурӯҳро барои содироти давомот интихоб кунед.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Курс</Label>
              <Select value={course} onValueChange={setCourse}>
                <SelectTrigger className="h-12 rounded-2xl border-slate-100 bg-white shadow-sm focus:ring-indigo-500/20">
                   <SelectValue placeholder="Ҳама" />
                </SelectTrigger>
                <SelectContent className="rounded-2xl border-slate-100 shadow-xl">
                  <SelectItem value="all">Ҳама</SelectItem>
                  {[1, 2, 3, 4, 5].map(c => (
                    <SelectItem key={c} value={c.toString()}>{c}-ум курс</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Ҷустуҷӯ</Label>
              <Input 
                placeholder="Номи гурӯҳ..."
                className="h-12 rounded-2xl border-slate-100 bg-white shadow-sm focus-visible:ring-indigo-500/20"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Интихоби Гурӯҳ</Label>
            <Select value={groupId} onValueChange={setGroupId}>
              <SelectTrigger className="h-12 rounded-2xl border-slate-100 bg-white shadow-sm focus:ring-indigo-500/20">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-slate-400" />
                  <SelectValue placeholder="Ҳамаи гурӯҳҳо" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-2xl border-slate-100 shadow-xl max-h-[300px]">
                <SelectItem value="all" className="rounded-xl">Ҳамаи гурӯҳҳо</SelectItem>
                {groups.map((g) => (
                  <SelectItem key={g.id} value={g.id} className="rounded-xl">{g.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Давраи ҳисобот</Label>
            <div className="grid grid-cols-3 gap-3">
              {[
                { id: "daily", label: "Рӯзона", icon: Calendar },
                { id: "weekly", label: "Ҳафтаина", icon: CalendarDays },
                { id: "monthly", label: "Моҳона", icon: CalendarDays },
              ].map((p) => (
                <button
                  key={p.id}
                  onClick={() => setPeriod(p.id)}
                  className={cn(
                    "flex flex-col items-center justify-center p-4 rounded-2xl border transition-all gap-2",
                    period === p.id
                      ? "bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-100"
                      : "bg-white border-slate-100 text-slate-500 hover:bg-slate-50"
                  )}
                >
                  <p.icon className={cn("h-5 w-5", period === p.id ? "text-white" : "text-slate-400")} />
                  <span className="text-[10px] font-black uppercase tracking-tight">{p.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0 border-t border-slate-50 pt-6 mt-2">
          <Button variant="ghost" onClick={onClose} className="rounded-xl font-bold text-slate-500">Бекор кардан</Button>
          <Button
            onClick={handleExport}
            disabled={isExporting}
            className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black px-6 shadow-lg shadow-indigo-100"
          >
            {isExporting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Download className="h-4 w-4 mr-2" />}
            Зеркашӣ (Excel)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

