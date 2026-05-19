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
import { FileSpreadsheet, Download, Loader2, Users, Filter, WalletCards, Search, TrendingDown } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface DebtExportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /** Pass null for university-wide (Rector) export */
  facultyId: string | null;
}

const DEFAULT_COLUMNS = [
  { key: "student.profile.last_name", label: "Фамилия" },
  { key: "student.profile.first_name", label: "Ном" },
  { key: "student.group.name", label: "Гурӯҳ" },
  { key: "student.course", label: "Курс" },
  { key: "amount", label: "Маблағи умумӣ" },
  { key: "paid_amount", label: "Пардохтшуда" },
  { key: "balance_amount", label: "Қарз" },
  { key: "student.profile.phone", label: "Телефон" },
];

export function DebtExportDialog({ isOpen, onClose, facultyId }: DebtExportDialogProps) {
  const [selectedKeys, setSelectedKeys] = useState<string[]>(DEFAULT_COLUMNS.map(c => c.key));
  const [isExporting, setIsExporting] = useState(false);

  // Filters state
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [minDebt, setMinDebt] = useState<string>("0");
  const [search, setSearch] = useState("");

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
        .from("student_contracts")
        .select(`
          amount, paid_amount, balance_amount,
          student:students!inner(
            course, faculty_id,
            profile:profiles!students_profile_fkey(first_name, last_name, phone),
            group:groups(name)
          )
        `)
        .gt("balance_amount", parseFloat(minDebt) || 0);

      if (facultyId) query = query.eq("student.faculty_id", facultyId);

      if (courseFilter !== "all") query = query.eq("student.course", parseInt(courseFilter));

      const { data: rawData, error } = await query;
      if (error) throw error;

      // Apply search filter client-side (doubly-nested PostgREST .or() is unreliable)
      const filtered = search
        ? (rawData ?? []).filter((item: any) => {
            const q = search.toLowerCase();
            const last = (item.student?.profile?.last_name ?? "").toLowerCase();
            const first = (item.student?.profile?.first_name ?? "").toLowerCase();
            return last.includes(q) || first.includes(q);
          })
        : (rawData ?? []);

      if (!filtered.length) {
        toast.error("Маълумот барои содирот ёфт нашуд");
        return;
      }

      // Transform data
      const exportData = filtered.map((item: any) => {
        const row: any = {};
        DEFAULT_COLUMNS.forEach(col => {
          if (selectedKeys.includes(col.key)) {
            const value = col.key.split('.').reduce((obj, key) => obj?.[key], item);
            row[col.label] = value ?? "—";
          }
        });
        return row;
      });

      const ws = XLSX.utils.json_to_sheet(exportData);
      ws["!cols"] = [{ wch: 18 }, { wch: 16 }, { wch: 14 }, { wch: 8 }, { wch: 16 }, { wch: 16 }, { wch: 14 }, { wch: 16 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Қарздорон");
      XLSX.writeFile(wb, `ruyxati_qarzdoron_${new Date().getTime()}.xlsx`);
      toast.success("Рӯйхати қарздорон омода шуд");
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
        <DialogHeader className="p-8 bg-rose-600/5 border-b border-rose-600/10 shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-600 text-white flex items-center justify-center shadow-lg shadow-rose-600/20">
              <TrendingDown className="h-6 w-6" />
            </div>
            <div>
              <DialogTitle className="text-2xl font-black text-slate-900 tracking-tight">Экспорти Рӯйхати Қарздорон</DialogTitle>
              <DialogDescription className="text-slate-500 font-medium mt-1">
                Филтри донишҷӯёне, ки бақияи пардохт доранд.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar">
          {/* --- Filters Section --- */}
          <div className="space-y-4">
             <div className="flex items-center gap-2 mb-2">
                <Filter className="h-4 w-4 text-rose-600" />
                <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Филтрҳои молиявӣ</h3>
             </div>
             
             <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                   <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Курс</Label>
                   <Select value={courseFilter} onValueChange={setCourseFilter}>
                      <SelectTrigger className="h-11 rounded-xl bg-white border-slate-100 shadow-sm focus:ring-rose-500/20">
                         <SelectValue placeholder="Ҳама курсҳо" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl shadow-2xl">
                         <SelectItem value="all">Ҳама курсҳо</SelectItem>
                         {[1, 2, 3, 4, 5].map(c => <SelectItem key={c} value={c.toString()}>{c}-ум курс</SelectItem>)}
                      </SelectContent>
                   </Select>
                </div>

                <div className="space-y-1.5">
                   <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Ҳадди ақали қарз (TJS)</Label>
                   <Input 
                      type="number"
                      placeholder="Масалан: 1000"
                      className="h-11 rounded-xl bg-white border-slate-100 shadow-sm focus-visible:ring-rose-500/20"
                      value={minDebt}
                      onChange={(e) => setMinDebt(e.target.value)}
                   />
                </div>

                <div className="space-y-1.5 md:col-span-2">
                   <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Ҷустуҷӯ аз рӯи ном</Label>
                   <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input 
                        placeholder="Фамилия ё Ном..."
                        className="h-11 pl-10 rounded-xl bg-white border-slate-100 shadow-sm focus-visible:ring-rose-500/20"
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
                <FileSpreadsheet className="h-4 w-4 text-rose-600" />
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
                         ? "bg-rose-600 border-rose-600 text-white shadow-md" 
                         : "bg-white border-slate-100 text-slate-600 hover:bg-slate-50"
                     )}
                   >
                      <Checkbox 
                        id={col.key} 
                        checked={selectedKeys.includes(col.key)} 
                        onCheckedChange={() => {}} 
                        className={cn(
                          "rounded-md border-slate-300",
                          selectedKeys.includes(col.key) && "border-white bg-white data-[state=checked]:bg-white data-[state=checked]:text-rose-600"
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
            className="h-11 px-8 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs uppercase tracking-widest gap-2 shadow-lg shadow-rose-100"
          >
            {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Экспорт ба Excel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
