import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Archive, Search, Layers, Calendar, User, FileText, ArrowUpRight, Hash, Clock, FileArchive, Eye } from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SmartBadge } from "@/components/smart";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn, initials } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const ARCHIVE_TYPE_LABELS: Record<string, string> = {
  graduated: "Хатмкарда",
  expelled: "Ихроҷшуда",
  transferred: "Интиқолшуда",
  documents: "Ҳуҷҷатҳо",
  other: "Дигар",
};

export default function RegistrarArchivesPage() {
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [selectedRecord, setSelectedRecord] = useState<any>(null);

  const { data: records = [], isLoading } = useQuery({
    queryKey: ["registrar-archives"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("archive_records")
        .select(`
          *,
          student:students(
            id, user_id, student_id_number, course,
            profile:profiles(first_name, last_name, avatar_url)
          )
        `)
        .order("archived_at", { ascending: false });
      
      if (error) {
        console.error("Archive error:", error);
        throw error;
      }
      return data ?? [];
    },
  });

  const filtered = useMemo(() => {
    return records.filter((r) => {
      const s = r.student?.profile;
      const q = search.trim().toLowerCase();
      const matchesSearch = !q || 
        r.notes?.toLowerCase().includes(q) || 
        r.student?.student_id_number?.toLowerCase().includes(q) ||
        s?.first_name?.toLowerCase().includes(q) ||
        s?.last_name?.toLowerCase().includes(q);
        
      const matchesType = filterType === "all" || r.archive_type === filterType;
      return matchesSearch && matchesType;
    });
  }, [records, search, filterType]);

  const stats = {
    total: records.length,
    graduated: records.filter(r => r.archive_type === "graduated").length,
    expelled: records.filter(r => r.archive_type === "expelled").length,
  };

  return (
    <div className="premium-page animate-in fade-in duration-500">
      <div className="max-w-[1440px] mx-auto space-y-8 px-6">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
             <div className="w-12 h-12 rounded-2xl bg-amber-500/10 flex items-center justify-center text-amber-600 shadow-sm border border-amber-500/10"><Archive className="h-6 w-6" /></div>
             <div>
                <h1 className="text-2xl font-black tracking-tight text-slate-900 leading-none">Бойгонии рақамӣ</h1>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1.5 flex items-center gap-2">
                   <FileArchive className="h-3 w-3" /> Ҳуҷҷатҳо ва парвандаҳои бойгонишуда
                </p>
             </div>
          </div>

          <div className="flex items-center gap-3 bg-white/40 backdrop-blur-xl p-1.5 rounded-2xl border border-white shadow-sm overflow-x-auto no-scrollbar max-w-full">
             <div className="relative group shrink-0">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <Input placeholder="Ҷустуҷӯ аз рӯи ном ё ID..." className="h-10 pl-10 w-[240px] rounded-xl bg-white border-none text-xs font-bold shadow-none" value={search} onChange={(e) => setSearch(e.target.value)} />
             </div>

             <Select value={filterType} onValueChange={setFilterType}>
                <SelectTrigger className="h-10 w-[160px] rounded-xl bg-white border-none text-xs font-bold shadow-none shrink-0"><SelectValue placeholder="Намуд" /></SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl p-1">
                   <SelectItem value="all" className="rounded-lg font-bold text-xs py-2.5">Ҳамаи намудҳо</SelectItem>
                   {Object.entries(ARCHIVE_TYPE_LABELS).map(([k, v]) => <SelectItem key={k} value={k} className="rounded-lg font-bold text-xs py-2.5">{v}</SelectItem>)}
                </SelectContent>
             </Select>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
           {[
             { label: "Ҳамагӣ парвандаҳо", value: stats.total, icon: Layers, tone: "blue" },
             { label: "Хатмкардаҳо", value: stats.graduated, icon: FileText, tone: "emerald" },
             { label: "Ихроҷшудаҳо", value: stats.expelled, icon: Archive, tone: "rose" },
           ].map((s, i) => (
             <div key={i} className="p-5 rounded-[2rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 flex items-center gap-5 hover:border-primary/10 transition-all cursor-default group">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform", s.tone === "blue" ? "bg-blue-500 shadow-blue-500/20" : s.tone === "emerald" ? "bg-emerald-500 shadow-emerald-500/20" : "bg-rose-500 shadow-rose-500/20")}>
                   <s.icon className="h-5 w-5" />
                </div>
                <div><p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{s.label}</p><p className="text-xl font-black text-slate-800 leading-none mt-1">{s.value}</p></div>
             </div>
           ))}
        </div>

        {/* Mosaic Grid */}
        {isLoading ? (
          <div className="grid grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-44 bg-white/40 rounded-[2.5rem] animate-pulse border border-slate-100" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20 text-center space-y-4 bg-white/40 rounded-[3rem] border border-dashed border-slate-200">
             <div className="w-16 h-16 rounded-3xl bg-slate-100 flex items-center justify-center text-slate-300 mx-auto"><Archive className="h-8 w-8" /></div>
             <p className="text-slate-400 font-bold italic">Дар бойгонӣ парванда ёфт нашуд.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map(r => (
              <div key={r.id} onClick={() => setSelectedRecord(r)} className="group relative rounded-[2.2rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 hover:border-amber-500/20 transition-all duration-500 cursor-pointer overflow-hidden flex flex-col p-6">
                 <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                       <Avatar className="h-10 w-10 rounded-xl shadow-sm border border-slate-100">
                         <AvatarImage src={r.student?.profile?.avatar_url || ""} />
                         <AvatarFallback className="bg-amber-50 text-amber-600 font-black text-[10px]">{initials(r.student?.profile?.last_name, r.student?.profile?.first_name)}</AvatarFallback>
                       </Avatar>
                       <div>
                          <p className="text-xs font-black text-slate-800">{r.student?.profile?.last_name} {r.student?.profile?.first_name}</p>
                          <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1 mt-0.5"><Hash className="h-2 w-2" /> {r.student?.student_id_number || "---"}</p>
                       </div>
                    </div>
                    <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center text-slate-300 group-hover:bg-amber-50 group-hover:text-amber-500 transition-colors">
                       <ArrowUpRight className="h-4 w-4" />
                    </div>
                 </div>

                 <div className="flex-1 mb-4">
                    <p className="text-[11px] text-slate-500 leading-relaxed line-clamp-2 font-medium">{r.notes || "Тавсиф ворид нашудааст."}</p>
                 </div>

                 <div className="pt-4 border-t border-slate-50 flex items-center justify-between mt-auto">
                    <SmartBadge variant={r.archive_type === 'graduated' ? 'success' : r.archive_type === 'expelled' ? 'danger' : 'neutral'} className="text-[8px] uppercase tracking-widest px-2 py-0.5">
                       {ARCHIVE_TYPE_LABELS[r.archive_type] || r.archive_type}
                    </SmartBadge>
                    <div className="flex items-center gap-1.5 text-slate-400">
                       <Calendar className="h-3 w-3" />
                       <span className="text-[9px] font-black">{r.archived_at ? format(new Date(r.archived_at), "dd.MM.yyyy") : "—"}</span>
                    </div>
                 </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog open={!!selectedRecord} onOpenChange={(o) => !o && setSelectedRecord(null)}>
         <DialogContent className="max-w-md p-0 overflow-hidden rounded-[2.2rem] border-none shadow-2xl">
            {selectedRecord && (
              <>
                 <div className="p-8 bg-amber-500/5 border-b border-amber-500/10 flex flex-col items-center text-center gap-4">
                    <Avatar className="h-20 w-20 rounded-[1.5rem] shadow-xl shadow-amber-500/20 border-4 border-white transform rotate-3">
                       <AvatarImage src={selectedRecord.student?.profile?.avatar_url || ""} />
                       <AvatarFallback className="bg-amber-500 text-white font-black text-lg">{initials(selectedRecord.student?.profile?.last_name, selectedRecord.student?.profile?.first_name)}</AvatarFallback>
                    </Avatar>
                    <div>
                       <DialogTitle className="text-lg font-black text-slate-900">{selectedRecord.student?.profile?.last_name} {selectedRecord.student?.profile?.first_name}</DialogTitle>
                       <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1 flex items-center justify-center gap-1"><Hash className="h-3 w-3" /> {selectedRecord.student?.student_id_number}</p>
                    </div>
                 </div>
                 <div className="p-8 bg-white space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                       <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex flex-col items-center justify-center text-center">
                          <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest mb-1 flex items-center gap-1"><Layers className="h-3 w-3" /> Намуд</span>
                          <span className="text-sm font-black text-slate-800">{ARCHIVE_TYPE_LABELS[selectedRecord.archive_type] || selectedRecord.archive_type}</span>
                       </div>
                       <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex flex-col items-center justify-center text-center">
                          <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest mb-1 flex items-center gap-1"><Calendar className="h-3 w-3" /> Сана</span>
                          <span className="text-sm font-black text-slate-800">{selectedRecord.archived_at ? format(new Date(selectedRecord.archived_at), "dd.MM.yyyy") : "—"}</span>
                       </div>
                    </div>
                    
                    <div className="space-y-2">
                       <h4 className="text-[10px] font-black uppercase text-slate-400 tracking-widest flex items-center gap-2"><FileText className="h-3 w-3" /> Тафсилот</h4>
                       <p className="text-sm text-slate-600 bg-slate-50 p-4 rounded-2xl border border-slate-100 leading-relaxed font-medium">
                          {selectedRecord.notes || "Ягон тафсилот ё сабаб ворид нашудааст."}
                       </p>
                    </div>
                 </div>
                 <div className="p-6 border-t border-slate-50 bg-slate-50/50 flex justify-center">
                    <Button variant="ghost" onClick={() => setSelectedRecord(null)} className="h-10 px-10 rounded-xl font-black text-[10px] uppercase tracking-widest text-slate-400 hover:bg-slate-100">Пӯшидан</Button>
                 </div>
              </>
            )}
         </DialogContent>
      </Dialog>
    </div>
  );
}
