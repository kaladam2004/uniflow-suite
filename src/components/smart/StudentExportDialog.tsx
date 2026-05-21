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
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { FileSpreadsheet, Download, Loader2, Users, Filter, GraduationCap, Search } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface StudentExportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /** Pass null for university-wide (Rector) export */
  facultyId: string | null;
}

const DEFAULT_COLUMNS = [
  { key: "id_number",           label: "ID Донишҷӯ" },
  { key: "profile.last_name",   label: "Фамилия" },
  { key: "profile.first_name",  label: "Ном" },
  { key: "profile.middle_name", label: "Номи падар" },
  { key: "group.name",          label: "Гурӯҳ" },
  { key: "course",              label: "Курс" },
  { key: "status",              label: "Ҳолат" },
  { key: "funding_type",        label: "Шакли таҳсил" },
  { key: "study_form",          label: "Шакли таҳсил (форма)" },
  { key: "social_category",     label: "Категорияи иҷтимоӣ" },
  { key: "profile.phone",       label: "Телефон" },
  { key: "profile.email",       label: "Email" },
  { key: "birth_date",          label: "Санаи таваллуд" },
];

const SOCIAL_LABELS: Record<string, string> = {
  none: "Ягон",
  half_orphan: "Нимятим",
  orphan: "Ятим",
  disabled: "Маюб",
};

export function StudentExportDialog({ isOpen, onClose, facultyId }: StudentExportDialogProps) {
  const [selectedKeys, setSelectedKeys] = useState<string[]>(DEFAULT_COLUMNS.map(c => c.key));
  const [isExporting, setIsExporting] = useState(false);

  // Filters state
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [groupId, setGroupId] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [fundingFilter, setFundingFilter] = useState<string>("all");
  const [socialFilter, setSocialFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  // Fetch groups for filters
  const { data: groups = [] } = useQuery({
    queryKey: ["faculty-groups-for-student-export", facultyId, courseFilter],
    enabled: isOpen,
    queryFn: async () => {
      let query = supabase
        .from("groups")
        .select("id, name, course")
        .is("deleted_at", null)
        .order("name");

      if (facultyId) query = query.eq("faculty_id", facultyId);
      if (courseFilter !== "all") {
        query = query.eq("course", parseInt(courseFilter));
      }

      const { data } = await query;
      return data || [];
    }
  });

  const handleToggle = (key: string) => {
    setSelectedKeys(prev => 
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  const handleExport = async () => {
    if (selectedKeys.length === 0) {
      toast.error("Ҳақаллан як сутунро интихоб кунед");
      return;
    }

    setIsExporting(true);
    try {
      let query = supabase
        .from("students")
        .select(`
          id, student_id_number, status, funding_type, course, birth_date, study_form, social_category,
          profile:profiles!students_profile_fkey(first_name, last_name, middle_name, phone, email),
          group:groups(id, name)
        `)
        .is("deleted_at", null);

      if (facultyId) query = query.eq("faculty_id", facultyId);

      if (courseFilter !== "all") query = query.eq("course", parseInt(courseFilter));
      if (groupId !== "all") query = query.eq("group_id", groupId);
      if (statusFilter !== "all") query = query.eq("status", statusFilter as any);
      if (fundingFilter !== "all") query = query.eq("funding_type", fundingFilter as any);
      if (socialFilter !== "all") query = query.eq("social_category", socialFilter as any);
      
      const { data: rawData, error } = await query;
      if (error) throw error;

      // Apply search filter client-side (PostgREST doesn't support .or() on nested profile columns)
      const filtered = search
        ? (rawData ?? []).filter((item: any) => {
            const q = search.toLowerCase();
            return (
              (item.student_id_number ?? "").toLowerCase().includes(q) ||
              (item.profile?.last_name ?? "").toLowerCase().includes(q) ||
              (item.profile?.first_name ?? "").toLowerCase().includes(q)
            );
          })
        : (rawData ?? []);

      if (!filtered.length) {
        toast.error("Маълумот барои содирот ёфт нашуд");
        return;
      }

      // Transform data based on selected columns
      const exportData = filtered.map((item: any) => {
        const row: any = {};
        DEFAULT_COLUMNS.forEach(col => {
          if (selectedKeys.includes(col.key)) {
            let value: any;
            if (col.key === "id_number") value = item.student_id_number;
            else if (col.key === "birth_date") value = item.birth_date;
            else if (col.key === "study_form") value = item.study_form;
            else if (col.key === "social_category") value = SOCIAL_LABELS[item.social_category] ?? item.social_category;
            else value = col.key.split('.').reduce((obj: any, k: string) => obj?.[k], item);
            
            // Localization/Formatting
            if (col.key === "status") {
              value = value === "active" ? "Фаъол" : value === "expelled" ? "Хориҷшуда" : value === "academic_leave" ? "Рухсатии академӣ" : value;
            }
            if (col.key === "funding_type") {
              value = value === "budget" ? "Буҷавӣ" : value === "contract" ? "Шартномавӣ" : value;
            }
            if (col.key === "study_form") {
              value = value === "full_time" ? "Рӯзона" : value === "part_time" ? "Ғоибона" : value === "evening" ? "Бегоҳона" : value;
            }
            if (col.key === "birth_date" && value && value !== "—") {
              value = new Date(value).toLocaleDateString("ru-RU");
            }

            row[col.label] = value ?? "—";
          }
        });
        return row;
      });

      const ws = XLSX.utils.json_to_sheet(exportData);
      ws["!cols"] = [
        { wch: 12 }, { wch: 18 }, { wch: 16 }, { wch: 18 },
        { wch: 14 }, { wch: 8 }, { wch: 14 }, { wch: 14 },
        { wch: 16 }, { wch: 24 }, { wch: 8 }, { wch: 14 },
      ];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Донишҷӯён");
      XLSX.writeFile(wb, `ruyxati_donishjuyon_${new Date().getTime()}.xlsx`);
      toast.success("Рӯйхати донишҷӯён омода шуд");
      onClose();
    } catch (error) {
      console.error(error);
      toast.error("Хатогӣ ҳангоми экспорт");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto rounded-[32px] border-none shadow-2xl bg-white/95 backdrop-blur-xl p-0 outline-none flex flex-col">
        <DialogHeader className="p-8 bg-emerald-600/5 border-b border-emerald-600/10 shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-600/20">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div>
              <DialogTitle className="text-2xl font-black text-slate-900 tracking-tight">Экспорти Рӯйхати Донишҷӯён</DialogTitle>
              <DialogDescription className="text-slate-500 font-medium mt-1">
                Танзими филтрҳо ва сутунҳо барои гузориши Excel.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar">
          {/* --- Filters Section --- */}
          <div className="space-y-4">
             <div className="flex items-center gap-2 mb-2">
                <Filter className="h-4 w-4 text-emerald-600" />
                <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Филтрҳои стратегӣ</h3>
             </div>
             
             <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                   <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Курс</Label>
                   <Select value={courseFilter} onValueChange={(v) => { setCourseFilter(v); setGroupId("all"); }}>
                      <SelectTrigger className="h-11 rounded-xl bg-white border-slate-100 shadow-sm focus:ring-emerald-500/20">
                         <SelectValue placeholder="Ҳама" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl shadow-2xl">
                         <SelectItem value="all">Ҳама курсҳо</SelectItem>
                         {[1, 2, 3, 4, 5].map(c => <SelectItem key={c} value={c.toString()}>{c}-ум курс</SelectItem>)}
                      </SelectContent>
                   </Select>
                </div>

                <div className="space-y-1.5">
                   <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Гурӯҳ</Label>
                   <Select value={groupId} onValueChange={setGroupId}>
                      <SelectTrigger className="h-11 rounded-xl bg-white border-slate-100 shadow-sm focus:ring-emerald-500/20">
                         <SelectValue placeholder="Ҳама" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl shadow-2xl max-h-[250px]">
                         <SelectItem value="all">Ҳама гурӯҳҳо</SelectItem>
                         {groups.map(g => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                      </SelectContent>
                   </Select>
                </div>

                <div className="space-y-1.5">
                   <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Ҳолат</Label>
                   <Select value={statusFilter} onValueChange={setStatusFilter}>
                      <SelectTrigger className="h-11 rounded-xl bg-white border-slate-100 shadow-sm focus:ring-emerald-500/20">
                         <SelectValue placeholder="Ҳама" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl shadow-2xl">
                         <SelectItem value="all">Ҳама ҳолатҳо</SelectItem>
                         <SelectItem value="active">Фаъол</SelectItem>
                         <SelectItem value="expelled">Хориҷшуда</SelectItem>
                         <SelectItem value="academic_leave">Рухсатии академӣ</SelectItem>
                      </SelectContent>
                   </Select>
                </div>

                <div className="space-y-1.5">
                   <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Шакли таҳсил</Label>
                   <Select value={fundingFilter} onValueChange={setFundingFilter}>
                      <SelectTrigger className="h-11 rounded-xl bg-white border-slate-100 shadow-sm focus:ring-emerald-500/20">
                         <SelectValue placeholder="Ҳама" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl shadow-2xl">
                         <SelectItem value="all">Ҳама шаклҳо</SelectItem>
                         <SelectItem value="budget">Буҷавӣ</SelectItem>
                         <SelectItem value="contract">Шартномавӣ</SelectItem>
                      </SelectContent>
                   </Select>
                </div>

                <div className="space-y-1.5">
                   <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Категорияи иҷтимоӣ</Label>
                   <Select value={socialFilter} onValueChange={setSocialFilter}>
                      <SelectTrigger className="h-11 rounded-xl bg-white border-slate-100 shadow-sm focus:ring-emerald-500/20">
                         <SelectValue placeholder="Ҳама" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl shadow-2xl">
                         <SelectItem value="all">Ҳама категорияҳо</SelectItem>
                         <SelectItem value="none">Ягон</SelectItem>
                         <SelectItem value="half_orphan">Нимятим</SelectItem>
                         <SelectItem value="orphan">Ятим</SelectItem>
                         <SelectItem value="disabled">Маюб</SelectItem>
                      </SelectContent>
                   </Select>
                </div>


                <div className="space-y-1.5 col-span-2 md:col-span-2">
                   <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Ҷустуҷӯ</Label>
                   <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input 
                        placeholder="Ном ё ID..."
                        className="h-11 pl-10 rounded-xl bg-white border-slate-100 shadow-sm focus-visible:ring-emerald-500/20"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                   </div>
                </div>
             </div>
          </div>

          {/* --- Columns Section --- */}
          <div className="space-y-4">
             <div className="flex items-center gap-2 mb-2">
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Интихоби сутунҳо</h3>
             </div>
             
             <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {DEFAULT_COLUMNS.map((col) => (
                   <div 
                     key={col.key} 
                     onClick={() => handleToggle(col.key)}
                     className={cn(
                       "flex items-center gap-3 p-3 rounded-2xl border transition-all cursor-pointer",
                       selectedKeys.includes(col.key) 
                         ? "bg-emerald-600 border-emerald-600 text-white shadow-md" 
                         : "bg-white border-slate-100 text-slate-600 hover:bg-slate-50"
                     )}
                   >
                      <Checkbox 
                        id={col.key} 
                        checked={selectedKeys.includes(col.key)} 
                        onCheckedChange={() => {}} // Handled by div onClick
                        className={cn(
                          "rounded-md border-slate-300",
                          selectedKeys.includes(col.key) && "border-white bg-white data-[state=checked]:bg-white data-[state=checked]:text-emerald-600"
                        )}
                      />
                      <Label htmlFor={col.key} className="text-[10px] font-black uppercase tracking-tighter cursor-pointer">{col.label}</Label>
                   </div>
                ))}
             </div>
          </div>
        </div>

        <DialogFooter className="p-8 bg-slate-50/50 border-t border-slate-100 flex items-center gap-3 shrink-0">
          <Button variant="ghost" onClick={onClose} className="h-11 px-6 rounded-xl font-black text-xs uppercase tracking-widest text-slate-500">
            Бекор кардан
          </Button>
          <Button 
            onClick={handleExport} 
            disabled={isExporting}
            className="h-11 px-8 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-widest gap-2 shadow-lg shadow-emerald-100"
          >
            {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Экспорт ба Excel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
