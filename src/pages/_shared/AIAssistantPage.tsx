import { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { 
  Sparkles, 
  Search, 
  FileSpreadsheet, 
  FileText, 
  Loader2, 
  Download, 
  ArrowRight,
  Database,
  ShieldCheck,
  AlertCircle,
  Users2
} from "lucide-react";
import { toast } from "sonner";
import { downloadCsv } from "@/lib/exportCsv";
import { downloadPdf } from "@/lib/exportPdf";
import { SmartCard, SmartTable } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { motion, AnimatePresence } from "framer-motion";

interface ToolCall {
  name: string;
  args: any;
  result: { count?: number; rows?: any[]; error?: string };
}

const TOOL_LABELS: Record<string, string> = {
  list_student_debtors: "Рӯйхати қарздорон",
  list_at_risk_students: "Донишҷӯёни хатарнок",
  list_failing_students: "Имтиҳон супоридан натавонистагон",
  faculty_performance_summary: "Натиҷаи факултетҳо",
  count_students_by_status: "Шумора аз рӯи статус",
};

const SUGGESTIONS = [
  { label: "Қарздорон", text: "Рӯйхати донишҷӯёни қарздорро нишон деҳ" },
  { label: "Хатарҳо", text: "Кадом донишҷӯён дар хатари баланд ҳастанд?" },
  { label: "Нокомҳо", text: "Кадом донишҷӯён имтиҳонро супорида натавонистанд?" },
  { label: "Натиҷаҳо", text: "Натиҷаи миёнаи факултетҳоро муқоиса кун" },
];

export default function AIAssistantPage() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ answer: string; toolCall?: ToolCall } | null>(null);

  const generateReport = async (override?: string) => {
    const q = (override ?? query).trim();
    if (!q || loading) return;

    setLoading(true);
    setResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("ai-assistant", {
        body: { question: q, history: [] },
      });

      if (error) throw error;
      const res = data as any;
      if (res.error) throw new Error(res.error);

      const toolCall = res.tool_calls?.find((tc: any) => tc.result?.rows?.length);
      
      setResult({
        answer: res.answer || "Таҳлил бо муваффақият анҷом ёфт.",
        toolCall: toolCall
      });
      
      if (!toolCall && !res.answer) {
         toast.info("Маълумот ёфт нашуд. Лутфан саволро аниқтар кунед.");
      }
    } catch (e: any) {
      toast.error(e.message ?? "Хатогӣ ҳангоми таҳлил");
    } finally {
      setLoading(false);
    }
  };

  const exportCsv = () => {
    if (!result?.toolCall?.result?.rows?.length) return;
    const tc = result.toolCall;
    const ts = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    downloadCsv(`${tc.name}_${ts}.csv`, tc.result.rows);
    toast.success("CSV бо муваффақият содирот шуд");
  };

  const exportPdf = () => {
    if (!result?.toolCall?.result?.rows?.length) return;
    const tc = result.toolCall;
    const ts = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    const title = TOOL_LABELS[tc.name] ?? tc.name;
    downloadPdf({
      filename: `${tc.name}_${ts}.pdf`,
      title: `SMART UMS — ${title}`,
      subtitle: `Таҳлили зеҳнии AI Assistant  •  ${tc.result.rows.length} сатр`,
      rows: tc.result.rows as Record<string, unknown>[],
    });
    toast.success("PDF бо муваффақият содирот шуд");
  };

  const columns = useMemo(() => {
    if (!result?.toolCall?.result?.rows?.length) return [];
    const firstRow = result.toolCall.result.rows[0];
    return Object.keys(firstRow).map(key => ({
      key,
      header: key.replace(/_/g, " ").toUpperCase(),
      render: (r: any) => (
        <span className="text-xs font-bold text-slate-700">{String(r[key])}</span>
      )
    }));
  }, [result]);

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-700 pb-20 p-6 md:p-10">
      
      {/* ── Header ────────────────────────────────────────── */}
      <div className="flex flex-col items-center text-center space-y-4 pt-10">
        <div className="w-20 h-20 rounded-[32px] bg-gradient-to-br from-indigo-600 to-violet-700 text-white flex items-center justify-center shadow-2xl shadow-indigo-200">
          <Sparkles className="h-10 w-10" />
        </div>
        <div className="space-y-2">
          <h1 className="text-4xl font-black text-slate-900 tracking-tight">AI Таҳлил ва Гузоришҳо</h1>
          <p className="text-slate-500 font-medium max-w-2xl mx-auto leading-relaxed">
            Дархости худро ворид кунед — AI маълумотро таҳлил карда, ҷадвал ва ҳисоботи PDF/CSV месозад.
          </p>
        </div>
      </div>

      {/* ── Query Input Area ─────────────────────────────── */}
      <div className="relative max-w-3xl mx-auto">
        <div className="absolute inset-0 bg-indigo-500/5 blur-[100px] rounded-full" />
        <SmartCard className="relative border-none shadow-2xl shadow-indigo-100/50 rounded-[40px] overflow-hidden bg-white/90 backdrop-blur-xl">
          <div className="p-8 space-y-6">
            <div className="relative group">
              <Search className="absolute left-6 top-1/2 -translate-y-1/2 h-6 w-6 text-slate-400 group-focus-within:text-indigo-600 transition-colors" />
              <Input 
                placeholder="Масалан: Донишҷӯёни қарздор..."
                className="h-18 pl-16 pr-32 bg-slate-50 border-slate-100 rounded-3xl font-bold text-slate-900 placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-indigo-500/20 text-lg transition-all"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && generateReport()}
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                <Button 
                  onClick={() => generateReport()}
                  disabled={loading || !query.trim()}
                  className="h-12 px-8 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-indigo-200 gap-2 transition-all active:scale-95"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                  Иҷро
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s.text}
                  onClick={() => { setQuery(s.text); generateReport(s.text); }}
                  className="px-4 py-2 rounded-xl bg-indigo-50 text-indigo-700 text-[10px] font-black uppercase tracking-widest hover:bg-indigo-100 transition-all border border-indigo-100/50"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </SmartCard>
      </div>

      {/* ── Results Area ─────────────────────────────────── */}
      <AnimatePresence mode="wait">
        {loading ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-4"
          >
            <div className="flex flex-col items-center justify-center py-20 space-y-4">
              <div className="relative">
                 <Loader2 className="h-12 w-12 text-indigo-600 animate-spin" />
                 <Database className="h-5 w-5 text-indigo-400 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
              </div>
              <div className="text-center">
                <p className="text-lg font-black text-slate-800">AI маълумотро ҷамъоварӣ мекунад...</p>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mt-1">Интизор шавед</p>
              </div>
            </div>
          </motion.div>
        ) : result ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="space-y-6"
          >
            {/* Summary Card */}
            <div className="bg-emerald-50 border border-emerald-100 p-6 rounded-[32px] flex items-start gap-4">
               <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-lg shadow-emerald-200">
                  <ShieldCheck className="h-6 w-6" />
               </div>
               <div className="flex-1">
                 <h3 className="text-[10px] font-black text-emerald-700 uppercase tracking-widest mb-1">Хулосаи AI</h3>
                 <p className="text-slate-700 font-medium leading-relaxed">{result.answer}</p>
               </div>
            </div>

            {/* Table Card */}
            {result.toolCall?.result?.rows?.length ? (
              <SmartCard 
                title={TOOL_LABELS[result.toolCall.name] || "Рӯйхати маълумот"} 
                number="01"
                flush
                className="border border-slate-200 shadow-2xl shadow-slate-200/50 rounded-[44px] overflow-hidden bg-white"
                action={
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={exportCsv} className="h-10 px-4 rounded-xl font-black text-[10px] uppercase tracking-widest gap-2 bg-white border-slate-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 transition-all">
                      <FileSpreadsheet className="h-4 w-4" />
                      Excel
                    </Button>
                    <Button variant="outline" size="sm" onClick={exportPdf} className="h-10 px-4 rounded-xl font-black text-[10px] uppercase tracking-widest gap-2 bg-white border-slate-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-all">
                      <FileText className="h-4 w-4" />
                      PDF
                    </Button>
                  </div>
                }
              >
                <SmartTable
                  rows={result.toolCall.result.rows}
                  columns={columns}
                  rowKey={(r, i) => i}
                />
              </SmartCard>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 bg-slate-50 rounded-[44px] border border-dashed border-slate-200">
                <AlertCircle className="h-12 w-12 text-slate-300 mb-4" />
                <p className="text-slate-500 font-bold uppercase tracking-widest text-xs">Маълумот барои ин дархост ёфт нашуд</p>
              </div>
            )}
          </motion.div>
        ) : (
          <div className="flex flex-col items-center justify-center py-24 text-center opacity-30 grayscale">
            <Database className="h-20 w-20 text-slate-400 mb-4" />
            <p className="text-slate-500 font-black uppercase tracking-[0.3em] text-xs">Махзани маълумот омода аст</p>
          </div>
        )}
      </AnimatePresence>

      {/* ── Footer ───────────────────────────────────────── */}
      <div className="max-w-2xl mx-auto p-8 bg-indigo-600 text-white rounded-[40px] shadow-2xl shadow-indigo-200 flex items-center gap-6 relative overflow-hidden">
        <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-3xl" />
        <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0">
          <Download className="h-7 w-7" />
        </div>
        <p className="text-[11px] font-bold leading-relaxed uppercase tracking-widest opacity-80">
          Ҳамаи гузоришҳо тавассути AI дар вақти воқеӣ сохта мешаванд. Барои амнияти маълумот, ҳамаи амалиётҳо дар журнал сабт мешаванд.
        </p>
      </div>
    </div>
  );
}
