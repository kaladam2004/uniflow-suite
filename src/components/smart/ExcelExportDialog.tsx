import React, { useState } from "react";
import * as XLSX from "xlsx";
import { 
  Dialog, DialogContent, DialogHeader, 
  DialogTitle, DialogDescription, DialogFooter 
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { FileSpreadsheet, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface Column {
  key: string;
  label: string;
}

interface ExcelExportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  columns: Column[];
  fetchData: () => Promise<any[]>;
  fileName: string;
}

export function ExcelExportDialog({ 
  isOpen, 
  onClose, 
  title, 
  columns, 
  fetchData, 
  fileName 
}: ExcelExportDialogProps) {
  const [selectedKeys, setSelectedKeys] = useState<string[]>(columns.map(c => c.key));
  const [isExporting, setIsExporting] = useState(false);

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
      const rawData = await fetchData();
      
      // Transform data based on selected columns
      const exportData = rawData.map(item => {
        const row: any = {};
        columns.forEach(col => {
          if (selectedKeys.includes(col.key)) {
            // Support nested keys like 'profile.first_name'
            const value = col.key.split('.').reduce((obj, key) => obj?.[key], item);
            row[col.label] = value ?? "—";
          }
        });
        return row;
      });

      // Create Excel Workbook
      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
      
      // Download
      XLSX.writeFile(wb, `${fileName}.xlsx`);
      toast.success("Файли Excel бо муваффақият омода шуд");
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
      <DialogContent className="sm:max-w-[500px] rounded-[32px] border-none shadow-2xl bg-white/95 backdrop-blur-xl">
        <DialogHeader>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4 shadow-inner">
            <FileSpreadsheet className="h-6 w-6" />
          </div>
          <DialogTitle className="text-2xl font-black text-slate-900 tracking-tight">Экспорт ба Excel</DialogTitle>
          <DialogDescription className="text-slate-400 font-medium">
            Сутунҳоеро, ки мехоҳед дар файл бошанд, интихоб кунед.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-4 py-6">
          {columns.map((col) => (
            <div key={col.key} className="flex items-center space-x-3 p-3 rounded-2xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-100">
              <Checkbox 
                id={col.key} 
                checked={selectedKeys.includes(col.key)} 
                onCheckedChange={() => handleToggle(col.key)}
                className="rounded-md border-slate-300 data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600"
              />
              <Label htmlFor={col.key} className="text-sm font-bold text-slate-700 cursor-pointer">{col.label}</Label>
            </div>
          ))}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="ghost" onClick={onClose} className="rounded-xl font-bold text-slate-500">Бекор кардан</Button>
          <Button 
            onClick={handleExport} 
            disabled={isExporting}
            className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black px-6 shadow-lg shadow-emerald-100"
          >
            {isExporting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Download className="h-4 w-4 mr-2" />}
            Зеркашӣ (Excel)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
