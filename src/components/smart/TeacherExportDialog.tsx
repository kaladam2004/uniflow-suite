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
import { FileSpreadsheet, Download, Loader2, Users, Filter, BookOpen, Search, Building2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface TeacherExportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /** Pass null for university-wide (Rector) export */
  facultyId: string | null;
}

const DEFAULT_COLUMNS = [
  { key: "profile.last_name", label: "Фамилия" },
  { key: "profile.first_name", label: "Ном" },
  { key: "profile.middle_name", label: "Номи падар" },
  { key: "department.name_tg", label: "Кафедра" },
  { key: "profile.phone", label: "Телефон" },
  { key: "profile.email", label: "Email" },
  { key: "profile.gender", label: "Ҷинс" },
];

export function TeacherExportDialog({ isOpen, onClose, facultyId }: TeacherExportDialogProps) {
  const [selectedKeys, setSelectedKeys] = useState<string[]>(DEFAULT_COLUMNS.map(c => c.key));
  const [isExporting, setIsExporting] = useState(false);

  // Filters state
  const [departmentId, setDepartmentId] = useState<string>("all");
  const [genderFilter, setGenderFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  // Fetch departments for filters
  const { data: departments = [] } = useQuery({
    queryKey: ["faculty-departments-for-export", facultyId],
    enabled: isOpen,
    queryFn: async () => {
      let query = supabase
        .from("departments")
        .select("id, name_tg")
        .is("deleted_at", null)
        .order("name_tg");
      if (facultyId) query = query.eq("faculty_id", facultyId);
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
        .from("user_roles")
        .select(`
          id,
          profile:profiles(first_name, last_name, middle_name, phone, email, gender),
          department:departments(id, name_tg)
        `)
        .eq("role", "teacher")
        .is("revoked_at", null);

      if (facultyId) query = query.eq("faculty_id", facultyId);

      if (departmentId !== "all") query = query.eq("department_id", departmentId);
      if (genderFilter !== "all") query = query.eq("profile.gender", genderFilter);
      
      if (search) {
        query = query.or(`profile.last_name.ilike.%${search}%, profile.first_name.ilike.%${search}%`);
      }

      const { data: rawData, error } = await query;
      if (error) throw error;

      // Transform data based on selected columns
      const exportData = (rawData ?? []).map(item => {
        const row: any = {};
        DEFAULT_COLUMNS.forEach(col => {
          if (selectedKeys.includes(col.key)) {
            let value = col.key.split('.').reduce((obj, key) => obj?.[key], item);
            
            if (col.key === "profile.gender") {
              value = value === "male" ? "Мард" : value === "female" ? "Зан" : value;
            }

            row[col.label] = value ?? "—";
          }
        });
        return row;
      });

      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Омӯзгорон");
      
      XLSX.writeFile(wb, `ruyxati_omuzgoron_${new Date().getTime()}.xlsx`);
      toast.success("Рӯйхати омӯзгорон омода шуд");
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
        <DialogHeader className="p-8 bg-indigo-600/5 border-b border-indigo-600/10 shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/20">
              <BookOpen className="h-6 w-6" />
            </div>
            <div>
              <DialogTitle className="text-2xl font-black text-slate-900 tracking-tight">Экспорти Рӯйхати Омӯзгорон</DialogTitle>
              <DialogDescription className="text-slate-500 font-medium mt-1">
                Танзими филтрҳо ва сутунҳо барои рӯйхати омӯзгорони факултет.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar">
          {/* --- Filters Section --- */}
          <div className="space-y-4">
             <div className="flex items-center gap-2 mb-2">
                <Filter className="h-4 w-4 text-indigo-600" />
                <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Филтрҳои ҷустуҷӯ</h3>
             </div>
             
             <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                   <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Кафедра</Label>
                   <Select value={departmentId} onValueChange={setDepartmentId}>
                      <SelectTrigger className="h-11 rounded-xl bg-white border-slate-100 shadow-sm focus:ring-indigo-500/20">
                         <SelectValue placeholder="Ҳама кафедраҳо" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl shadow-2xl max-h-[250px]">
                         <SelectItem value="all">Ҳама кафедраҳо</SelectItem>
                         {departments.map(d => <SelectItem key={d.id} value={d.id}>{d.name_tg}</SelectItem>)}
                      </SelectContent>
                   </Select>
                </div>

                <div className="space-y-1.5">
                   <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Ҷинс</Label>
                   <Select value={genderFilter} onValueChange={setGenderFilter}>
                      <SelectTrigger className="h-11 rounded-xl bg-white border-slate-100 shadow-sm focus:ring-indigo-500/20">
                         <SelectValue placeholder="Ҳама" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl shadow-2xl">
                         <SelectItem value="all">Ҳама</SelectItem>
                         <SelectItem value="male">Мард</SelectItem>
                         <SelectItem value="female">Зан</SelectItem>
                      </SelectContent>
                   </Select>
                </div>

                <div className="space-y-1.5 md:col-span-2">
                   <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Ҷустуҷӯ аз рӯи ном</Label>
                   <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input 
                        placeholder="Фамилия ё Ном..."
                        className="h-11 pl-10 rounded-xl bg-white border-slate-100 shadow-sm focus-visible:ring-indigo-500/20"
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
                <FileSpreadsheet className="h-4 w-4 text-indigo-600" />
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
                         ? "bg-indigo-600 border-indigo-600 text-white shadow-md" 
                         : "bg-white border-slate-100 text-slate-600 hover:bg-slate-50"
                     )}
                   >
                      <Checkbox 
                        id={col.key} 
                        checked={selectedKeys.includes(col.key)} 
                        onCheckedChange={() => {}} 
                        className={cn(
                          "rounded-md border-slate-300",
                          selectedKeys.includes(col.key) && "border-white bg-white data-[state=checked]:bg-white data-[state=checked]:text-indigo-600"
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
            className="h-11 px-8 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs uppercase tracking-widest gap-2 shadow-lg shadow-indigo-100"
          >
            {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Экспорт ба Excel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
