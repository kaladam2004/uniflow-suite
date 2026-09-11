/**
 * RectorAcademicExportPage — /rector/export
 * Premium redesign — glassmorphism header, gradient cards, animated stepper.
 */
import { useMemo, useState, useCallback, useEffect } from "react";
import { format as fmtDate } from "date-fns";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import * as XLSX from "xlsx";
import { supabase } from "@/integrations/supabase/client";
import {
  Search, Download, Loader2, CheckCircle2, AlertTriangle,
  ChevronLeft, ChevronRight, RotateCcw,
  FileSpreadsheet, Table2, FileJson, FileCode, Database,
  GraduationCap, Building2, BookMarked, FileText,
  Calendar, Star, BarChart3, Layers, Briefcase, Clock,
  Check, FileDown, History as HistoryIcon, FileArchive,
  Sparkles, ArrowUpDown,
} from "lucide-react";

/* ── Colours ─────────────────────────────────────────────────────────────── */
const SKY     = "hsl(199 89% 48%)";
const INDIGO  = "hsl(243 75% 59%)";
const AMBER   = "hsl(38 92% 50%)";
const EMERALD = "hsl(160 84% 39%)";
const ORANGE  = "hsl(25 95% 53%)";
const PRIMARY = INDIGO;

const CAT_META: Record<string, { color: string; gradient: string; label: string }> = {
  "Сохтор":   { color: SKY,    gradient: "from-sky-500/20 to-cyan-500/10",     label: "Сохтор" },
  "Барнома":  { color: INDIGO, gradient: "from-indigo-500/20 to-violet-500/10",label: "Барнома" },
  "Натиҷаҳо":{ color: AMBER,  gradient: "from-amber-500/20 to-orange-500/10", label: "Натиҷаҳо" },
};

/* ── Types ────────────────────────────────────────────────────────────────── */
type Fmt = "xlsx" | "csv" | "json" | "xml" | "sql";
type MainTab = "export" | "history";
type ExportMode = "single" | "multi";

interface ColDef { key: string; label: string }
interface Dataset {
  key: string; table: string; label: string; desc: string;
  icon: React.ElementType; color: string; category: string;
  dateCol?: string; cols?: ColDef[]; formats: Fmt[];
}

/* ── Dataset registry ────────────────────────────────────────────────────── */
const STD: Fmt[] = ["xlsx","csv","json","xml","sql"];

const ACADEMIC_DATASETS: Dataset[] = [
  { key:"faculties", table:"faculties", label:"Факулетҳо",
    desc:"Рӯйхати ҳамаи факулетҳо бо рамзҳо", icon:Building2, color:SKY, category:"Сохтор", formats:STD,
    cols:[{key:"code",label:"Рамз"},{key:"name_tg",label:"Ном (тоҷ.)"},{key:"name_ru",label:"Ном (рус.)"},{key:"description",label:"Тавзеҳ"}] },
  { key:"departments", table:"departments", label:"Кафедраҳо",
    desc:"Кафедраҳо ва пайванди онҳо ба факулетҳо", icon:Building2, color:SKY, category:"Сохтор", formats:STD,
    cols:[{key:"code",label:"Рамз"},{key:"name_tg",label:"Ном (тоҷ.)"},{key:"name_ru",label:"Ном (рус.)"},{key:"faculty_id",label:"Факулта"}] },
  { key:"groups", table:"groups", label:"Гурӯҳҳо",
    desc:"Гурӯҳҳои таҳсилӣ — курс, соли қабул, куратор", icon:Layers, color:SKY, category:"Сохтор", formats:STD,
    cols:[{key:"code",label:"Рамз"},{key:"name",label:"Ном"},{key:"faculty_id",label:"Факулта"},{key:"course",label:"Курс"},{key:"enrollment_year",label:"Соли қабул"},{key:"is_active",label:"Фаъол"}] },
  { key:"students", table:"students", label:"Донишҷӯён",
    desc:"Рӯйхати пурра — гурӯҳ, курс, GPA, ҳолат", icon:GraduationCap, color:SKY, category:"Сохтор", formats:STD,
    cols:[{key:"student_id_number",label:"Рақам"},{key:"group_id",label:"Гурӯҳ"},{key:"faculty_id",label:"Факулта"},{key:"course",label:"Курс"},{key:"status",label:"Ҳолат"},{key:"gpa",label:"GPA"},{key:"specialty",label:"Ихтисос"}] },
  { key:"teacher_profiles", table:"teacher_profiles", label:"Муаллимон",
    desc:"Профил, дараҷа ва унвони педагогӣ", icon:Briefcase, color:ORANGE, category:"Сохтор", formats:STD,
    cols:[{key:"user_id",label:"Корбар"},{key:"department_id",label:"Кафедра"},{key:"academic_title",label:"Унвон"},{key:"academic_degree",label:"Дараҷа"},{key:"is_active",label:"Фаъол"}] },

  { key:"academic_years", table:"academic_years", label:"Солҳои таҳсил",
    desc:"Солҳои таҳсилӣ ва ҳолати ҷорӣ", icon:Calendar, color:INDIGO, category:"Барнома", formats:STD, dateCol:"start_date",
    cols:[{key:"name",label:"Ном"},{key:"start_date",label:"Оғоз"},{key:"end_date",label:"Анҷом"},{key:"is_current",label:"Ҷорӣ"}] },
  { key:"semesters", table:"semesters", label:"Семестрҳо",
    desc:"Семестрҳои ҳар соли таҳсилӣ", icon:Clock, color:INDIGO, category:"Барнома", formats:STD },
  { key:"subjects", table:"subjects", label:"Фанҳо",
    desc:"Фанҳои дарсӣ — кредит, соат, кафедра", icon:BookMarked, color:INDIGO, category:"Барнома", formats:STD,
    cols:[{key:"code",label:"Рамз"},{key:"name_tg",label:"Ном (тоҷ.)"},{key:"department_id",label:"Кафедра"},{key:"credits",label:"Кредит"},{key:"hours",label:"Соат"}] },
  { key:"curriculum_plans", table:"curriculum_plans", label:"Нақшаҳои таълимӣ",
    desc:"Нақшаҳои таълимии ихтисосҳо", icon:FileText, color:INDIGO, category:"Барнома", formats:STD },
  { key:"syllabi", table:"syllabi", label:"Силлабусҳо",
    desc:"Барномаҳои таълимии фанҳо аз муаллимон", icon:FileText, color:INDIGO, category:"Барнома", formats:STD },
  { key:"schedule_lessons", table:"schedule_lessons", label:"Ҷадвали дарсӣ",
    desc:"Ҷадвали дарсҳо барои гурӯҳҳо ва аудиторияҳо", icon:Calendar, color:INDIGO, category:"Барнома", formats:STD },

  { key:"ratings", table:"ratings", label:"Рейтингҳо",
    desc:"Арзёбии R1, R2 бо баллҳо", icon:Star, color:AMBER, category:"Натиҷаҳо", formats:STD, dateCol:"created_at",
    cols:[{key:"student_id",label:"Донишҷӯ"},{key:"subject_id",label:"Фан"},{key:"kind",label:"Намуд"},{key:"score",label:"Балл"},{key:"created_at",label:"Сана"}] },
  { key:"final_results", table:"final_results", label:"Натиҷаҳои ниҳоӣ",
    desc:"R1 + R2 + имтиҳон = баҳои ниҳоӣ", icon:CheckCircle2, color:EMERALD, category:"Натиҷаҳо", formats:STD, dateCol:"computed_at",
    cols:[{key:"student_id",label:"Донишҷӯ"},{key:"subject_id",label:"Фан"},{key:"r1_score",label:"R1"},{key:"r2_score",label:"R2"},{key:"exam_score",label:"Имтиҳон"},{key:"final_score",label:"Ниҳоӣ"},{key:"letter_grade",label:"Ҳарф"},{key:"is_passed",label:"Гузашт"}] },
  { key:"exam_results", table:"exam_results", label:"Натиҷаҳои имтиҳон",
    desc:"Имтиҳонҳо бо балл, ғоибат ва сабаб", icon:CheckCircle2, color:AMBER, category:"Натиҷаҳо", formats:STD, dateCol:"created_at",
    cols:[{key:"exam_id",label:"Имтиҳон"},{key:"student_id",label:"Донишҷӯ"},{key:"score",label:"Балл"},{key:"is_absent",label:"Ғоиб"},{key:"created_at",label:"Сана"}] },
  { key:"attendance", table:"attendance", label:"Давомот",
    desc:"Ҳузур/ғоибӣ дар ҳар дарс", icon:BarChart3, color:AMBER, category:"Натиҷаҳо", formats:STD, dateCol:"created_at",
    cols:[{key:"student_id",label:"Донишҷӯ"},{key:"lesson_instance_id",label:"Дарс"},{key:"status",label:"Ҳолат"},{key:"created_at",label:"Сана"}] },
  { key:"transcripts", table:"transcripts", label:"Транскриптҳо",
    desc:"Қайдномаҳои тафсилии таҳсил", icon:FileText, color:AMBER, category:"Натиҷаҳо", formats:STD },
];

const CATEGORIES = ["Сохтор","Барнома","Натиҷаҳо"];

/* ── API ─────────────────────────────────────────────────────────────────── */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = (t: string) => (supabase as any).from(t);

async function fetchPreview(ds: Dataset, limit = 10): Promise<Record<string,unknown>[]> {
  const sel = ds.cols ? ds.cols.map(c=>c.key).join(",") : "*";
  const { data, error } = await db(ds.table).select(sel).limit(limit);
  if (error) throw error;
  return (data ?? []) as Record<string,unknown>[];
}

async function fetchRows(ds: Dataset, opts: { dateFrom?: string; dateTo?: string } = {}): Promise<Record<string,unknown>[]> {
  const sel = ds.cols ? ds.cols.map(c=>c.key).join(",") : "*";
  let q = db(ds.table).select(sel);
  if (ds.dateCol && opts.dateFrom) q = q.gte(ds.dateCol, opts.dateFrom);
  if (ds.dateCol && opts.dateTo)   q = q.lte(ds.dateCol, opts.dateTo);
  q = q.limit(50000);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as Record<string,unknown>[];
}

async function recordJob(dsKeys: string[], mode: string, format: string, rowCount: number) {
  try {
    const { data:{ user } } = await supabase.auth.getUser();
    await db("data_export_jobs").insert({
      dataset_keys: dsKeys, mode, format, filters: {}, row_count: rowCount,
      size_bytes: rowCount * 40, status: "completed",
      requested_by: user?.id ?? null, completed_at: new Date().toISOString(),
    });
  } catch { /* resilient */ }
}

/* ── Generators ──────────────────────────────────────────────────────────── */
const FMT_ICONS: Record<Fmt, React.ElementType> = {
  xlsx: FileSpreadsheet, csv: Table2, json: FileJson, xml: FileCode, sql: Database,
};
const FMT_LABELS: Record<Fmt, string> = {
  xlsx:"Excel (.xlsx)", csv:"CSV", json:"JSON", xml:"XML", sql:"SQL dump",
};

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function buildBlob(format: Fmt, rows: Record<string,unknown>[], table: string, label: string): Blob {
  if (format==="xlsx") {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), label.slice(0,31)||"Sheet1");
    const buf = XLSX.write(wb, {type:"array",bookType:"xlsx"}) as ArrayBuffer;
    return new Blob([buf], {type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
  }
  if (format==="csv") {
    const keys = Object.keys(rows[0]??{});
    const esc = (v:unknown) => { const s=v==null?"":String(v); return /[",\n]/.test(s)?`"${s.replace(/"/g,'""')}"`:s; };
    return new Blob(["\uFEFF"+[keys.join(","),...rows.map(r=>keys.map(k=>esc(r[k])).join(","))].join("\n")], {type:"text/csv;charset=utf-8"});
  }
  if (format==="json") return new Blob([JSON.stringify(rows,null,2)], {type:"application/json"});
  if (format==="xml") {
    const esc2=(v:unknown)=>String(v==null?"":v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
    const body=rows.map(r=>`  <row>\n${Object.entries(r).map(([k,v])=>`    <${k}>${esc2(v)}</${k}>`).join("\n")}\n  </row>`).join("\n");
    return new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n<${table}>\n${body}\n</${table}>\n`], {type:"application/xml"});
  }
  const cols=Object.keys(rows[0]??{});
  const lit=(v:unknown)=>{if(v==null)return"NULL";if(typeof v==="number")return String(v);if(typeof v==="boolean")return v?"TRUE":"FALSE";return`'${String(v).replace(/'/g,"''")}'`;};
  return new Blob([`-- SMART UMS rector — ${table}\nBEGIN;\n${rows.map(r=>`INSERT INTO ${table} (${cols.join(", ")}) VALUES (${cols.map(c=>lit(r[c])).join(", ")});`).join("\n")}\nCOMMIT;\n`], {type:"application/sql"});
}

async function saveZip(filename: string, files: {name:string;blob:Blob}[]) {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  for (const f of files) zip.file(f.name, f.blob);
  triggerDownload(await zip.generateAsync({type:"blob"}), `${filename}.zip`);
}

function colsOrAuto(rows: Record<string,unknown>[], cols?: ColDef[]): ColDef[] {
  if (cols && cols.length>0) return cols;
  if (!rows.length) return [];
  return Object.keys(rows[0]).map(k=>({key:k, label:k.replace(/_/g," ")}));
}

/* ══════════════════════════════════════════════════════════════════════════
   COLUMN SELECTOR — premium toggle grid + order list
══════════════════════════════════════════════════════════════════════════ */
function ColumnSelector({ ds, allCols, value, onChange }: {
  ds: Dataset; allCols: ColDef[]; value: string[]; onChange:(v:string[])=>void;
}) {
  const toggle = (k:string) => onChange(value.includes(k) ? value.filter(x=>x!==k) : [...value,k]);
  const moveUp = (i:number) => { if(i===0)return; const a=[...value];[a[i-1],a[i]]=[a[i],a[i-1]];onChange(a); };
  const moveDown = (i:number) => { if(i===value.length-1)return;const a=[...value];[a[i],a[i+1]]=[a[i+1],a[i]];onChange(a); };
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-bold" style={{color:"hsl(var(--foreground))"}}>Сутунҳо</p>
          <p className="text-xs" style={{color:"hsl(var(--muted-foreground))"}}>
            <span className="font-semibold" style={{color:ds.color}}>{value.length}</span> / {allCols.length} интихоб
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={()=>onChange(allCols.map(c=>c.key))}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
            style={{background:`${ds.color}15`,color:ds.color}}>Ҳама</button>
          <button onClick={()=>onChange([])}
            className="text-xs px-3 py-1.5 rounded-lg"
            style={{color:"hsl(var(--muted-foreground))",background:"hsl(var(--muted))"}}>Тоза</button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {allCols.map(c=>{
          const sel = value.includes(c.key);
          return (
            <button key={c.key} onClick={()=>toggle(c.key)}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs text-left transition-all hover:scale-[1.02]"
              style={{
                background:sel?`${ds.color}12`:"hsl(var(--background))",
                borderColor:sel?ds.color:"hsl(var(--border))",
                color:sel?ds.color:"hsl(var(--foreground))",
                boxShadow:sel?`0 0 12px ${ds.color}25`:"none",
              }}>
              <div className="w-4 h-4 rounded-md border-2 flex-none flex items-center justify-center transition-all"
                style={{background:sel?ds.color:"transparent", borderColor:sel?ds.color:"hsl(var(--border)/0.5)"}}>
                {sel&&<Check size={9} color="#fff"/>}
              </div>
              <span className="truncate font-medium">{c.label}</span>
            </button>
          );
        })}
      </div>

      {value.length>0 && (
        <div className="rounded-2xl overflow-hidden" style={{border:"1px solid hsl(var(--border))"}}>
          <div className="px-4 py-2.5 flex items-center gap-2" style={{background:"hsl(var(--muted)/0.5)"}}>
            <ArrowUpDown size={12} style={{color:"hsl(var(--muted-foreground))"}}/> 
            <p className="text-xs font-semibold tracking-wide uppercase" style={{color:"hsl(var(--muted-foreground))"}}>Тартиби сутунҳо</p>
          </div>
          <div className="divide-y" style={{borderColor:"hsl(var(--border)/0.5)"}}>
            {value.map((k,i)=>{
              const col=allCols.find(c=>c.key===k);
              return (
                <div key={k} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="text-xs w-5 h-5 flex items-center justify-center rounded-full font-bold flex-none"
                    style={{background:`${ds.color}15`,color:ds.color}}>{i+1}</span>
                  <span className="text-xs flex-1 font-medium" style={{color:"hsl(var(--foreground))"}}>{col?.label??k}</span>
                  <div className="flex gap-1">
                    <button onClick={()=>moveUp(i)} disabled={i===0}
                      className="w-6 h-6 rounded-lg flex items-center justify-center disabled:opacity-20 hover:bg-[hsl(var(--accent))] transition-colors"
                      style={{color:"hsl(var(--muted-foreground))"}}>↑</button>
                    <button onClick={()=>moveDown(i)} disabled={i===value.length-1}
                      className="w-6 h-6 rounded-lg flex items-center justify-center disabled:opacity-20 hover:bg-[hsl(var(--accent))] transition-colors"
                      style={{color:"hsl(var(--muted-foreground))"}}>↓</button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   EXPORT STEPPER — 6 steps, premium design
══════════════════════════════════════════════════════════════════════════ */
const STEP_LABELS = ["Сутунҳо","Филтрҳо","Пешнамоиш","Санҷиш","Формат","Тавлид"];
const EXPORT_MODES = [
  { key:"full",        label:"Пурра",                     hint:"Ҳамаи сабтҳо" },
  { key:"filtered",   label:"Филтршуда",                  hint:"Аз рӯи санаи муайян" },
  { key:"incremental",label:"Иловагӣ",                    hint:"Аз содироти охирин" },
] as const;
type ExMode = typeof EXPORT_MODES[number]["key"];

function AcademicExportStepper({ ds, onBack }: { ds: Dataset; onBack:()=>void }) {
  const [step, setStep] = useState<1|2|3|4|5|6>(1);
  const [sampleRows, setSampleRows] = useState<Record<string,unknown>[]>([]);
  const [loadingSample, setLoadingSample] = useState(true);
  const [cols, setCols] = useState<string[]>([]);
  const [allCols, setAllCols] = useState<ColDef[]>([]);
  const [mode, setMode] = useState<ExMode>("full");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [format, setFormat] = useState<Fmt>("xlsx");
  const [previewRows, setPreviewRows] = useState<Record<string,unknown>[]>([]);
  const [loadingPrev, setLoadingPrev] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [done, setDone] = useState<{rows:number}|null>(null);

  const lastKey = `smartums.rector.dex.${ds.key}`;
  const effectiveDateFrom = mode==="incremental" ? (localStorage.getItem(lastKey)??"") : dateFrom;

  useEffect(()=>{
    setLoadingSample(true);
    fetchPreview(ds, 20).then(rows=>{
      setSampleRows(rows);
      const ac=colsOrAuto(rows,ds.cols);
      setAllCols(ac); setCols(ac.map(c=>c.key));
      setFormat(ds.formats[0]);
    }).catch(()=>setSampleRows([])).finally(()=>setLoadingSample(false));
  }, [ds.key]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadPreview = useCallback(async()=>{
    setLoadingPrev(true);
    try { const r=await fetchRows(ds,{dateFrom:effectiveDateFrom||undefined,dateTo:dateTo||undefined}); setPreviewRows(r.slice(0,100)); }
    catch { setPreviewRows([]); } finally { setLoadingPrev(false); }
  },[ds,effectiveDateFrom,dateTo]);

  const goStep = useCallback((s:1|2|3|4|5|6)=>{ if(s===3)loadPreview(); setStep(s); },[loadPreview]);

  const validations = useMemo(()=>[
    {ok:cols.length>0, label:cols.length>0?`${cols.length} сутун интихоб шуд`:"Ягон сутун интихоб нашудааст"},
    {ok:previewRows.length>0||sampleRows.length===0, label:previewRows.length>0?`${previewRows.length} сабт тайёр`:"Дар ин филтр сабт нест"},
    {ok:!dateFrom||!dateTo||dateFrom<=dateTo, label:(!dateFrom||!dateTo||dateFrom<=dateTo)?"Филтри сана дуруст":"Санаи «аз» бояд пеш аз «то» бошад"},
  ],[cols,previewRows,sampleRows,dateFrom,dateTo]);
  const dateInvalid = !!dateFrom&&!!dateTo&&dateFrom>dateTo;

  const handleGenerate = useCallback(async()=>{
    setIsGenerating(true);
    try {
      const rows=await fetchRows(ds,{dateFrom:effectiveDateFrom||undefined,dateTo:dateTo||undefined});
      const finalRows=rows.map(r=>{const o:Record<string,unknown>={};for(const k of cols)o[k]=r[k];return o;});
      triggerDownload(buildBlob(format,finalRows,ds.table,ds.label),`${ds.key}_${fmtDate(new Date(),"yyyy-MM-dd")}.${format}`);
      localStorage.setItem(lastKey,new Date().toISOString());
      await recordJob([ds.key],mode,format,finalRows.length);
      setDone({rows:finalRows.length});
      toast.success(`«${ds.label}» — ${finalRows.length} сабт содир шуд`);
    } catch(e) { toast.error(`Хато: ${e instanceof Error?e.message:"Номаълум"}`); }
    finally { setIsGenerating(false); }
  },[ds,cols,format,mode,effectiveDateFrom,dateTo,lastKey]);

  if (loadingSample) return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 py-20">
      <div className="w-14 h-14 rounded-2xl flex items-center justify-center"
        style={{background:`${ds.color}15`}}>
        <Loader2 size={24} className="animate-spin" style={{color:ds.color}}/>
      </div>
      <p className="text-sm" style={{color:"hsl(var(--muted-foreground))"}}>Маълумот бор мешавад...</p>
    </div>
  );

  return (
    <div className="flex-1 overflow-y-auto">
      {/* Back bar */}
      <div className="sticky top-0 z-10 px-6 py-3 flex items-center gap-3 border-b"
        style={{background:"hsl(var(--background)/0.95)",backdropFilter:"blur(8px)",borderColor:"hsl(var(--border))"}}>
        <button onClick={onBack}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-medium transition-all hover:-translate-x-0.5"
          style={{borderColor:"hsl(var(--border))",color:"hsl(var(--foreground))"}}>
          <ChevronLeft size={13}/> Бозгашт
        </button>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg flex items-center justify-center" style={{background:`${ds.color}18`}}>
            <ds.icon size={13} style={{color:ds.color}}/>
          </div>
          <span className="text-sm font-semibold" style={{color:"hsl(var(--foreground))"}}>{ds.label}</span>
        </div>
      </div>

      <div className="p-6 max-w-3xl mx-auto">
        {/* Step indicator */}
        <div className="flex items-center mb-8 overflow-x-auto pb-2">
          {STEP_LABELS.map((label,i)=>{
            const n=(i+1) as 1|2|3|4|5|6;
            const isDone=step>n, isCur=step===n;
            return (
              <div key={n} className="flex items-center flex-none">
                <button onClick={()=>n<step&&goStep(n)} disabled={n>=step}
                  className="flex items-center gap-2 group">
                  <motion.div
                    animate={{scale:isCur?1.1:1}}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all"
                    style={{
                      background:isDone?EMERALD:isCur?ds.color:"hsl(var(--muted))",
                      color:isDone||isCur?"#fff":"hsl(var(--muted-foreground))",
                      boxShadow:isCur?`0 4px 16px ${ds.color}50`:"none",
                    }}>
                    {isDone?<CheckCircle2 size={14}/>:n}
                  </motion.div>
                  <span className="text-xs font-medium hidden md:block"
                    style={{color:isCur?ds.color:isDone?EMERALD:"hsl(var(--muted-foreground))"}}>
                    {label}
                  </span>
                </button>
                {i<STEP_LABELS.length-1 && (
                  <div className="w-8 md:w-12 h-0.5 mx-2 rounded-full transition-all"
                    style={{background:step>n?EMERALD:"hsl(var(--border))"}}/>
                )}
              </div>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={step}
            initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-10}}
            transition={{duration:0.2}}>

            {/* Step 1 */}
            {step===1 && (
              <div>
                <ColumnSelector ds={ds} allCols={allCols} value={cols} onChange={setCols}/>
                <div className="flex justify-end mt-6">
                  <button onClick={()=>goStep(2)} disabled={cols.length===0}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-40 transition-all hover:scale-[1.02]"
                    style={{background:ds.color,color:"#fff",boxShadow:`0 4px 16px ${ds.color}40`}}>
                    Идома <ChevronRight size={14}/>
                  </button>
                </div>
              </div>
            )}

            {/* Step 2 */}
            {step===2 && (
              <div className="max-w-md space-y-5">
                <div>
                  <p className="text-xs font-bold mb-3 tracking-widest uppercase" style={{color:"hsl(var(--muted-foreground))"}}>Намуди содирот</p>
                  <div className="grid grid-cols-1 gap-2">
                    {EXPORT_MODES.map(m=>(
                      <button key={m.key} onClick={()=>setMode(m.key)}
                        disabled={m.key!=="full"&&!ds.dateCol}
                        className="flex items-center justify-between px-4 py-3.5 rounded-2xl border text-left transition-all disabled:opacity-30"
                        style={{
                          borderColor:mode===m.key?ds.color:"hsl(var(--border))",
                          background:mode===m.key?`${ds.color}10`:"hsl(var(--background))",
                          boxShadow:mode===m.key?`0 0 20px ${ds.color}20`:"none",
                        }}>
                        <div>
                          <p className="text-sm font-semibold" style={{color:mode===m.key?ds.color:"hsl(var(--foreground))"}}>{m.label}</p>
                          <p className="text-xs mt-0.5" style={{color:"hsl(var(--muted-foreground))"}}>{m.hint}</p>
                        </div>
                        <div className="w-5 h-5 rounded-full border-2 flex items-center justify-center"
                          style={{borderColor:mode===m.key?ds.color:"hsl(var(--border))",background:mode===m.key?ds.color:"transparent"}}>
                          {mode===m.key&&<div className="w-2 h-2 rounded-full bg-white"/>}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
                {mode==="filtered" && ds.dateCol && (
                  <div className="rounded-2xl p-4 space-y-3" style={{background:"hsl(var(--muted)/0.5)",border:"1px solid hsl(var(--border))"}}>
                    <p className="text-xs font-bold tracking-widest uppercase" style={{color:"hsl(var(--muted-foreground))"}}>Филтри сана ({ds.dateCol})</p>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-xs mb-1 block" style={{color:"hsl(var(--muted-foreground))"}}>Аз:</label>
                        <input type="date" value={dateFrom} onChange={e=>setDateFrom(e.target.value)}
                          className="w-full rounded-xl border px-3 py-2 text-xs bg-transparent"
                          style={{borderColor:"hsl(var(--border))",color:"hsl(var(--foreground))"}}/>
                      </div>
                      <div>
                        <label className="text-xs mb-1 block" style={{color:"hsl(var(--muted-foreground))"}}>То:</label>
                        <input type="date" value={dateTo} onChange={e=>setDateTo(e.target.value)}
                          className="w-full rounded-xl border px-3 py-2 text-xs bg-transparent"
                          style={{borderColor:"hsl(var(--border))",color:"hsl(var(--foreground))"}}/>
                      </div>
                    </div>
                    {dateInvalid && (
                      <p className="text-xs flex items-center gap-1.5" style={{color:"hsl(347 89% 61%)"}}>
                        <AlertTriangle size={11}/> Санаи «аз» бояд пеш аз «то» бошад
                      </p>
                    )}
                  </div>
                )}
                {mode==="incremental" && (
                  <div className="rounded-2xl p-4" style={{background:`${ds.color}08`,border:`1px solid ${ds.color}30`}}>
                    <p className="text-xs" style={{color:"hsl(var(--foreground))"}}>
                      {localStorage.getItem(lastKey)
                        ? `Танҳо сабтҳои баъди ${fmtDate(new Date(localStorage.getItem(lastKey)!),"dd.MM.yyyy HH:mm")}`
                        : "Содироти қаблӣ нест — ҳамаи сабтҳо содир мешаванд"}
                    </p>
                  </div>
                )}
                <div className="flex gap-2 pt-2">
                  <button onClick={()=>setStep(1)} className="px-4 py-2.5 rounded-xl border text-sm"
                    style={{borderColor:"hsl(var(--border))",color:"hsl(var(--foreground))"}}>← Бозгашт</button>
                  <button onClick={()=>goStep(3)} disabled={dateInvalid}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-40"
                    style={{background:ds.color,color:"#fff",boxShadow:`0 4px 16px ${ds.color}40`}}>
                    Идома <ChevronRight size={14}/>
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Preview */}
            {step===3 && (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <p className="text-xs font-bold tracking-widest uppercase" style={{color:"hsl(var(--muted-foreground))"}}>Пешнамоиш — то 100 сабт</p>
                  {loadingPrev && <div className="flex items-center gap-2"><Loader2 size={12} className="animate-spin" style={{color:ds.color}}/><span className="text-xs" style={{color:ds.color}}>Бор мешавад...</span></div>}
                </div>
                {previewRows.length===0 && !loadingPrev
                  ? <div className="rounded-2xl py-14 text-center" style={{background:"hsl(var(--muted)/0.4)"}}>
                      <p className="text-sm" style={{color:"hsl(var(--muted-foreground))"}}>Дар ин филтр сабт ёфт нашуд</p>
                    </div>
                  : <div className="rounded-2xl overflow-auto max-h-[380px] border" style={{borderColor:"hsl(var(--border))"}}>
                      <table className="w-full text-xs">
                        <thead>
                          <tr style={{background:`${ds.color}10`}}>
                            {cols.map(k=>(
                              <th key={k} className="px-3 py-2.5 text-left font-bold whitespace-nowrap sticky top-0"
                                style={{background:`${ds.color}10`,color:ds.color}}>
                                {allCols.find(c=>c.key===k)?.label??k}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {previewRows.map((r,i)=>(
                            <tr key={i} className="transition-colors hover:bg-[hsl(var(--accent)/0.3)]"
                              style={{borderTop:"1px solid hsl(var(--border)/0.5)"}}>
                              {cols.map(k=>(
                                <td key={k} className="px-3 py-2 max-w-40 truncate"
                                  style={{color:"hsl(var(--foreground))"}}>{String(r[k]??"—")}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                }
                <div className="flex gap-2 mt-5">
                  <button onClick={()=>setStep(2)} className="px-4 py-2.5 rounded-xl border text-sm"
                    style={{borderColor:"hsl(var(--border))",color:"hsl(var(--foreground))"}}>← Бозгашт</button>
                  <button onClick={()=>setStep(4)}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold"
                    style={{background:ds.color,color:"#fff",boxShadow:`0 4px 16px ${ds.color}40`}}>
                    Идома <ChevronRight size={14}/>
                  </button>
                </div>
              </div>
            )}

            {/* Step 4: Validation */}
            {step===4 && (
              <div className="max-w-md">
                <p className="text-xs font-bold mb-4 tracking-widest uppercase" style={{color:"hsl(var(--muted-foreground))"}}>Санҷиш</p>
                <div className="space-y-2.5 mb-6">
                  {validations.map((v,i)=>(
                    <motion.div key={i} initial={{opacity:0,x:-10}} animate={{opacity:1,x:0}} transition={{delay:i*0.08}}
                      className="flex items-center gap-3 px-4 py-3 rounded-2xl"
                      style={{background:v.ok?`${EMERALD}0a`:`hsl(347 89% 61% / 0.05)`,border:`1px solid ${v.ok?EMERALD+"30":"hsl(347 89% 61% / 0.2)"}`}}>
                      {v.ok
                        ? <CheckCircle2 size={16} style={{color:EMERALD,flexShrink:0}}/>
                        : <AlertTriangle size={16} style={{color:"hsl(347 89% 61%)",flexShrink:0}}/>}
                      <span className="text-sm" style={{color:"hsl(var(--foreground))"}}>{v.label}</span>
                    </motion.div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button onClick={()=>setStep(3)} className="px-4 py-2.5 rounded-xl border text-sm"
                    style={{borderColor:"hsl(var(--border))",color:"hsl(var(--foreground))"}}>← Бозгашт</button>
                  <button onClick={()=>setStep(5)} disabled={cols.length===0||dateInvalid}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-40"
                    style={{background:ds.color,color:"#fff",boxShadow:`0 4px 16px ${ds.color}40`}}>
                    Идома <ChevronRight size={14}/>
                  </button>
                </div>
              </div>
            )}

            {/* Step 5: Format */}
            {step===5 && (
              <div className="max-w-md">
                <p className="text-xs font-bold mb-4 tracking-widest uppercase" style={{color:"hsl(var(--muted-foreground))"}}>Формати файл</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-6">
                  {ds.formats.map(f=>{
                    const FIcon=FMT_ICONS[f]; const sel=format===f;
                    return (
                      <button key={f} onClick={()=>setFormat(f)}
                        className="flex flex-col items-center gap-2 py-4 px-3 rounded-2xl border text-xs font-semibold transition-all hover:scale-[1.03]"
                        style={{
                          background:sel?`${ds.color}12`:"hsl(var(--background))",
                          borderColor:sel?ds.color:"hsl(var(--border))",
                          color:sel?ds.color:"hsl(var(--foreground))",
                          boxShadow:sel?`0 4px 20px ${ds.color}30`:"none",
                        }}>
                        <FIcon size={20}/>
                        {FMT_LABELS[f].split(" ")[0]}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <button onClick={()=>setStep(4)} className="px-4 py-2.5 rounded-xl border text-sm"
                    style={{borderColor:"hsl(var(--border))",color:"hsl(var(--foreground))"}}>← Бозгашт</button>
                  <button onClick={()=>setStep(6)}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold"
                    style={{background:ds.color,color:"#fff",boxShadow:`0 4px 16px ${ds.color}40`}}>
                    Идома <ChevronRight size={14}/>
                  </button>
                </div>
              </div>
            )}

            {/* Step 6: Generate */}
            {step===6 && (
              <div className="max-w-md">
                {!done ? (
                  <>
                    <div className="rounded-2xl overflow-hidden mb-5" style={{border:"1px solid hsl(var(--border))"}}>
                      <div className="px-5 py-3" style={{background:`${ds.color}10`,borderBottom:"1px solid hsl(var(--border)/0.5)"}}>
                        <p className="text-xs font-bold tracking-widest uppercase" style={{color:ds.color}}>Хулосаи содирот</p>
                      </div>
                      <div className="divide-y" style={{borderColor:"hsl(var(--border)/0.5)"}}>
                        {[
                          ["Маҷмӯа", ds.label],
                          ["Ҷадвал", ds.table],
                          ["Сутунҳо", `${cols.length} сутун`],
                          ["Намуд", EXPORT_MODES.find(m=>m.key===mode)?.label??mode],
                          ["Формат", FMT_LABELS[format]],
                        ].map(([l,v])=>(
                          <div key={l} className="flex items-center justify-between px-5 py-3">
                            <span className="text-xs" style={{color:"hsl(var(--muted-foreground))"}}>{l}</span>
                            <span className="text-xs font-semibold" style={{color:l==="Формат"?ds.color:"hsl(var(--foreground))"}}>{v}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={()=>setStep(5)} className="px-4 py-2.5 rounded-xl border text-sm"
                        style={{borderColor:"hsl(var(--border))",color:"hsl(var(--foreground))"}}>← Бозгашт</button>
                      <button onClick={handleGenerate} disabled={isGenerating}
                        className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold disabled:opacity-50 transition-all hover:scale-[1.02]"
                        style={{background:ds.color,color:"#fff",boxShadow:`0 6px 24px ${ds.color}50`}}>
                        {isGenerating?<><Loader2 size={15} className="animate-spin"/>Тавлид мешавад...</>:<><Download size={15}/>Тавлид ва зеркашӣ</>}
                      </button>
                    </div>
                  </>
                ) : (
                  <motion.div initial={{scale:0.9,opacity:0}} animate={{scale:1,opacity:1}}
                    className="rounded-2xl p-10 text-center" style={{background:"hsl(var(--card))",border:"1px solid hsl(var(--border))"}}>
                    <motion.div initial={{scale:0}} animate={{scale:1}} transition={{delay:0.1,type:"spring"}}
                      className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4"
                      style={{background:`${EMERALD}18`}}>
                      <CheckCircle2 size={30} style={{color:EMERALD}}/>
                    </motion.div>
                    <p className="text-lg font-bold mb-1" style={{color:"hsl(var(--foreground))"}}>Содирот анҷом ёфт!</p>
                    <p className="text-sm" style={{color:"hsl(var(--muted-foreground))"}}>{done.rows.toLocaleString()} сабт зеркашӣ шуд</p>
                    <button onClick={()=>{setStep(1);setDone(null);setPreviewRows([]);}}
                      className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border text-sm font-medium transition-all hover:scale-[1.02]"
                      style={{borderColor:"hsl(var(--border))",color:"hsl(var(--foreground))"}}>
                      <RotateCcw size={13}/>Боз содирот
                    </button>
                  </motion.div>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   DATASET PICKER — premium cards with glow
══════════════════════════════════════════════════════════════════════════ */
function AcademicDatasetPicker({ datasets, selectedKeys, multi, onToggle }: {
  datasets: Dataset[]; selectedKeys: Set<string>; multi: boolean; onToggle:(key:string)=>void;
}) {
  return (
    <div className="px-6 pt-3 pb-4">
      {datasets.length===0 && (
        <div className="py-10 text-center">
          <p className="text-sm" style={{color:"hsl(var(--muted-foreground))"}}>Ёфт нашуд</p>
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {datasets.map((ds,i)=>{
          const sel=selectedKeys.has(ds.key);
          return (
            <motion.button key={ds.key} onClick={()=>onToggle(ds.key)}
              initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} transition={{delay:i*0.04}}
              whileHover={{y:-3,scale:1.01}} whileTap={{scale:0.99}}
              className="w-full text-left rounded-2xl border p-4 transition-all"
              style={{
                background:sel?`${ds.color}10`:"hsl(var(--card))",
                borderColor:sel?ds.color:"hsl(var(--border))",
                boxShadow:sel?`0 0 24px ${ds.color}25,0 2px 8px hsl(var(--foreground)/0.05)`:"0 1px 4px hsl(var(--foreground)/0.04)",
              }}>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-none"
                  style={{background:`${ds.color}18`}}>
                  <ds.icon size={18} style={{color:ds.color}}/>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold truncate mb-0.5" style={{color:"hsl(var(--foreground))"}}>{ds.label}</p>
                  <p className="text-xs leading-relaxed" style={{
                    color:"hsl(var(--muted-foreground))", display:"-webkit-box",
                    WebkitLineClamp:2, WebkitBoxOrient:"vertical", overflow:"hidden"
                  }}>{ds.desc}</p>
                  <p className="text-xs mt-2 font-mono" style={{color:ds.color,fontSize:10,opacity:0.8}}>{ds.table}</p>
                </div>
                {multi
                  ? <div className="w-5 h-5 rounded-lg border-2 flex-none flex items-center justify-center mt-0.5 transition-all"
                      style={{background:sel?ds.color:"transparent",borderColor:sel?ds.color:"hsl(var(--border))"}}>
                      {sel&&<Check size={10} color="#fff"/>}
                    </div>
                  : <div className="w-7 h-7 rounded-xl flex items-center justify-center flex-none"
                      style={{background:`${ds.color}10`}}>
                      <ChevronRight size={14} style={{color:sel?ds.color:"hsl(var(--muted-foreground))"}}/>
                    </div>
                }
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   BULK PANEL — multi-dataset ZIP export
══════════════════════════════════════════════════════════════════════════ */
function AcademicBulkPanel({ selectedKeys, onClear }: { selectedKeys:Set<string>; onClear:()=>void }) {
  const selected=[...selectedKeys].map(k=>ACADEMIC_DATASETS.find(d=>d.key===k)!).filter(Boolean);
  const [format, setFormat] = useState<Fmt>("xlsx");
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<{current:number;total:number}|null>(null);

  const handleExport = useCallback(async()=>{
    if(!selected.length) return;
    setIsExporting(true); setProgress({current:0,total:selected.length});
    try {
      const files: {name:string;blob:Blob}[]=[]; let totalRows=0;
      for(let i=0;i<selected.length;i++){
        const ds=selected[i];
        const rows=await fetchRows(ds);
        totalRows+=rows.length;
        files.push({name:`${ds.key}.${format}`,blob:buildBlob(format,rows,ds.table,ds.label)});
        setProgress({current:i+1,total:selected.length});
      }
      await saveZip(`rector-academic-${fmtDate(new Date(),"yyyy-MM-dd_HHmm")}`,files);
      await recordJob(selected.map(d=>d.key),"multi","zip",totalRows);
      toast.success(`${selected.length} маҷмӯа дар ZIP содир шуд`);
    } catch(e) { toast.error(`Хато: ${e instanceof Error?e.message:"Номаълум"}`); }
    finally { setIsExporting(false); setProgress(null); }
  },[selected,format]);

  if(!selected.length) return (
    <div className="p-8 text-center">
      <FileArchive size={28} className="mx-auto mb-3" style={{color:"hsl(var(--muted-foreground))"}}/>
      <p className="text-sm" style={{color:"hsl(var(--muted-foreground))"}}>Аз рӯйхати боло якчанд маҷмӯаро интихоб кунед</p>
    </div>
  );

  return (
    <div className="max-w-xl mx-auto p-6">
      <div className="flex items-center justify-between mb-5">
        <div>
          <p className="text-sm font-bold" style={{color:"hsl(var(--foreground))"}}>
            <span style={{color:PRIMARY}}>{selected.length}</span> маҷмӯа интихоб шуд
          </p>
          <p className="text-xs" style={{color:"hsl(var(--muted-foreground))"}}>Дар як ZIP файли якҷоя содир мешавад</p>
        </div>
        <button onClick={onClear} className="text-xs px-3 py-1.5 rounded-lg"
          style={{color:"hsl(var(--muted-foreground))",background:"hsl(var(--muted))"}}>Тоза кардан</button>
      </div>

      {/* Selected chips */}
      <div className="flex flex-wrap gap-2 mb-5">
        {selected.map(ds=>(
          <div key={ds.key} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium"
            style={{background:`${ds.color}12`,color:ds.color,border:`1px solid ${ds.color}30`}}>
            <ds.icon size={11}/>{ds.label}
          </div>
        ))}
      </div>

      {/* Format picker */}
      <p className="text-xs font-bold mb-3 tracking-widest uppercase" style={{color:"hsl(var(--muted-foreground))"}}>Формати файл</p>
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 mb-5">
        {(["xlsx","csv","json","xml","sql"] as Fmt[]).map(f=>{
          const FIcon=FMT_ICONS[f]; const sel=format===f;
          return (
            <button key={f} onClick={()=>setFormat(f)}
              className="flex flex-col items-center gap-1.5 py-3 rounded-2xl border text-xs font-semibold transition-all hover:scale-[1.04]"
              style={{
                background:sel?"hsl(var(--primary)/0.1)":"hsl(var(--background))",
                borderColor:sel?"hsl(var(--primary))":"hsl(var(--border))",
                color:sel?"hsl(var(--primary))":"hsl(var(--foreground))",
                boxShadow:sel?`0 4px 16px hsl(var(--primary)/0.25)`:"none",
              }}>
              <FIcon size={18}/>
              <span style={{fontSize:10}}>{f.toUpperCase()}</span>
            </button>
          );
        })}
      </div>

      {/* Progress */}
      {progress && (
        <div className="mb-4">
          <div className="h-2 rounded-full overflow-hidden" style={{background:"hsl(var(--muted))"}}>
            <motion.div className="h-full rounded-full" style={{background:PRIMARY}}
              animate={{width:`${(progress.current/progress.total)*100}%`}}/>
          </div>
          <p className="text-xs mt-1.5 text-center" style={{color:PRIMARY}}>
            {progress.current}/{progress.total} маҷмӯа коркард шуд
          </p>
        </div>
      )}

      <button onClick={handleExport} disabled={isExporting}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-bold disabled:opacity-50 transition-all hover:scale-[1.01]"
        style={{background:PRIMARY,color:"#fff",boxShadow:`0 6px 24px ${PRIMARY}40`}}>
        {isExporting?<><Loader2 size={15} className="animate-spin"/>Тайёр мешавад...</>:<><FileArchive size={15}/>ZIP сохтан ва зеркашӣ</>}
      </button>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   HISTORY PANEL — premium job list
══════════════════════════════════════════════════════════════════════════ */
function AcademicHistoryPanel() {
  const [jobs, setJobs] = useState<{id:string;dataset_keys:string[];mode:string;format:string;row_count:number;size_bytes:number;created_at:string;download_count:number}[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string|null>(null);
  const rectKeys = useMemo(()=>new Set(ACADEMIC_DATASETS.map(d=>d.key)),[]);

  const refresh = useCallback(async()=>{
    setLoading(true);
    try {
      const {data}=await db("data_export_jobs").select("*").order("created_at",{ascending:false}).limit(50);
      setJobs((data??[]).filter((j:{dataset_keys:string[]})=>j.dataset_keys.some((k:string)=>rectKeys.has(k))));
    } catch { /* ignore */ } finally { setLoading(false); }
  },[rectKeys]);

  useEffect(()=>{ refresh(); },[refresh]);

  const redownload = useCallback(async(job:typeof jobs[0])=>{
    setBusyId(job.id);
    try {
      for (const key of job.dataset_keys) {
        const ds=ACADEMIC_DATASETS.find(d=>d.key===key);
        if(!ds) continue;
        const rows=await fetchRows(ds);
        triggerDownload(buildBlob((job.format as Fmt)||"xlsx",rows,ds.table,ds.label),`${ds.key}_${fmtDate(new Date(),"yyyy-MM-dd")}.${job.format}`);
      }
      toast.success("Бозгузорӣ оғоз шуд");
    } catch(e) { toast.error(`Хато: ${e instanceof Error?e.message:"Номаълум"}`); }
    finally { setBusyId(null); }
  },[]);

  const fmtSize=(b:number)=>b<1024?`${b}Б`:b<1048576?`${(b/1024).toFixed(1)}КБ`:`${(b/1048576).toFixed(1)}МБ`;
  const fmtColor:Record<string,string>={xlsx:EMERALD,csv:SKY,json:AMBER,xml:ORANGE,sql:PRIMARY,zip:"hsl(258 90% 66%)"};

  return (
    <div className="px-6 pt-4 pb-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-sm font-bold" style={{color:"hsl(var(--foreground))"}}>Таърихи содирот</h2>
          <p className="text-xs mt-0.5" style={{color:"hsl(var(--muted-foreground))"}}>Содироти маълумоти академии ректор</p>
        </div>
        <button onClick={refresh} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold"
          style={{background:`${PRIMARY}12`,color:PRIMARY}}>
          <RotateCcw size={11}/>Навсозӣ
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-3 py-10">
          <Loader2 size={16} className="animate-spin" style={{color:PRIMARY}}/>
          <p className="text-sm" style={{color:"hsl(var(--muted-foreground))"}}>Бор мешавад...</p>
        </div>
      ) : jobs.length===0 ? (
        <div className="rounded-2xl py-12 text-center" style={{background:"hsl(var(--muted)/0.3)"}}>
          <HistoryIcon size={28} className="mx-auto mb-2" style={{color:"hsl(var(--muted-foreground))"}}/>
          <p className="text-sm font-medium" style={{color:"hsl(var(--foreground))"}}>Ҳанӯз содиротеро иҷро накардаед</p>
          <p className="text-xs mt-1" style={{color:"hsl(var(--muted-foreground))"}}>Аввал маҷмӯае содир кунед</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          {jobs.map((job,i)=>{
            const dsLabels=job.dataset_keys.map(k=>ACADEMIC_DATASETS.find(d=>d.key===k)?.label??k);
            const fmt=(job.format||"").toLowerCase() as string;
            const fmtC=fmtColor[fmt]||PRIMARY;
            return (
              <motion.div key={job.id} initial={{opacity:0,y:6}} animate={{opacity:1,y:0}} transition={{delay:i*0.04}}
                className="flex items-center gap-3 px-4 py-3 rounded-2xl border"
                style={{borderColor:"hsl(var(--border))",background:"hsl(var(--card))"}}>
                <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-none"
                  style={{background:`${fmtC}12`}}>
                  <FileDown size={14} style={{color:fmtC}}/>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold truncate" style={{color:"hsl(var(--foreground))"}}>{dsLabels.join(", ")}</p>
                  <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                    <span className="text-xs px-1.5 py-0.5 rounded-full font-bold"
                      style={{background:`${fmtC}12`,color:fmtC,fontSize:10}}>{job.format.toUpperCase()}</span>
                    <span className="text-xs" style={{color:"hsl(var(--muted-foreground))",fontSize:11}}>{job.row_count.toLocaleString()} сабт · {fmtSize(job.size_bytes)}</span>
                    <span className="text-xs" style={{color:"hsl(var(--muted-foreground))",fontSize:11}}>{fmtDate(new Date(job.created_at),"dd.MM.yyyy HH:mm")}</span>
                  </div>
                </div>
                <button onClick={()=>redownload(job)} disabled={busyId===job.id}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-medium disabled:opacity-50 flex-none"
                  style={{borderColor:"hsl(var(--border))",color:"hsl(var(--foreground))"}}>
                  {busyId===job.id?<Loader2 size={11} className="animate-spin"/>:<Download size={11}/>}
                  <span style={{fontSize:11}}>Бозгузорӣ</span>
                </button>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   MAIN PAGE — Premium layout with gradient hero header
══════════════════════════════════════════════════════════════════════════ */
type ExMode2 = "single"|"multi";

export default function RectorAcademicExportPage() {
  const [mainTab, setMainTab] = useState<MainTab>("export");
  const [exportMode, setExportMode] = useState<ExMode2>("single");
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [pickedKey, setPickedKey] = useState<string|null>(null);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());

  const pickedDs = pickedKey ? ACADEMIC_DATASETS.find(d=>d.key===pickedKey)??null : null;

  const filteredDatasets = useMemo(()=>{
    let list = activeCategory==="all" ? ACADEMIC_DATASETS : ACADEMIC_DATASETS.filter(d=>d.category===activeCategory);
    if(search.trim()){ const q=search.toLowerCase(); list=list.filter(d=>d.label.toLowerCase().includes(q)||d.desc.toLowerCase().includes(q)||d.table.includes(q)); }
    return list;
  },[activeCategory,search]);

  const handleToggle = (key:string) => {
    if(exportMode==="single") { setPickedKey(key); }
    else { setSelectedKeys(prev=>{ const n=new Set(prev); n.has(key)?n.delete(key):n.add(key); return n; }); }
  };

  const handleModeChange = (m:ExMode2) => { setExportMode(m); setPickedKey(null); setSelectedKeys(new Set()); };

  const totalCount = ACADEMIC_DATASETS.length;
  const catCounts = CATEGORIES.reduce<Record<string,number>>((a,c)=>({...a,[c]:ACADEMIC_DATASETS.filter(d=>d.category===c).length}), {});

  return (
    <div className="-mx-4 md:-mx-7 -my-5 md:-my-7 flex flex-col"
      style={{height:"calc(100vh - 56px)", background:"hsl(var(--background))", overflow:"hidden"}}>

      {/* ── Gradient Hero Header ── */}
      <header className="flex-none relative overflow-hidden px-6 py-3.5 border-b"
        style={{borderColor:"hsl(var(--border))"}}>
        {/* Background glow blobs */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-8 -left-8 w-48 h-48 rounded-full opacity-30"
            style={{background:`radial-gradient(circle, ${INDIGO} 0%, transparent 70%)`,filter:"blur(32px)"}}/>
          <div className="absolute -top-4 right-20 w-32 h-32 rounded-full opacity-20"
            style={{background:`radial-gradient(circle, ${SKY} 0%, transparent 70%)`,filter:"blur(24px)"}}/>
        </div>
        <div className="relative flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl flex items-center justify-center"
              style={{background:`linear-gradient(135deg, ${INDIGO}, ${SKY})`,boxShadow:`0 4px 20px ${INDIGO}40`}}>
              <Sparkles size={18} color="white"/>
            </div>
            <div>
              <h1 className="text-base font-bold" style={{color:"hsl(var(--foreground))"}}>
                Маркази содироти маълумоти академӣ
              </h1>
              <p className="text-xs mt-0.5" style={{color:"hsl(var(--muted-foreground))"}}>
                {totalCount} маҷмӯа · танҳо барои ректор
              </p>
            </div>
          </div>
          {/* Stat pills */}
          <div className="flex items-center gap-2 flex-wrap">
            {CATEGORIES.map(cat=>{
              const m=CAT_META[cat];
              return (
                <div key={cat} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold"
                  style={{background:`${m.color}12`,color:m.color,border:`1px solid ${m.color}20`}}>
                  {catCounts[cat]} {cat}
                </div>
              );
            })}
          </div>
        </div>
      </header>

      {/* ── Tabs ── */}
      <div className="flex-none px-6 border-b flex items-center gap-1"
        style={{borderColor:"hsl(var(--border))"}}>
        {([
          ["export",  Download,     "Содирот"],
          ["history", HistoryIcon,  "Таърих"],
        ] as const).map(([key,Icon,label])=>(
          <button key={key} onClick={()=>setMainTab(key as MainTab)}
            className="flex items-center gap-1.5 px-3 py-3 text-sm font-medium transition-all"
            style={{
              color:mainTab===key?"hsl(var(--primary))":"hsl(var(--muted-foreground))",
              borderBottom:mainTab===key?`2px solid hsl(var(--primary))`:"2px solid transparent",
            }}>
            <Icon size={14}/>{label}
          </button>
        ))}
      </div>

      {/* ── Filter toolbar (export tab, no stepper) ── */}
      {mainTab==="export" && !pickedDs && (
        <div className="flex-none px-6 py-3 border-b space-y-2.5"
          style={{borderColor:"hsl(var(--border))"}}>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Mode selector */}
            <div className="flex items-center gap-0.5 p-1 rounded-xl" style={{background:"hsl(var(--muted)/0.7)"}}>
              {([["single","Якто"],["multi","ZIP"]] as const).map(([m,l])=>(
                <button key={m} onClick={()=>handleModeChange(m as ExMode2)}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all"
                  style={exportMode===m
                    ?{background:"hsl(var(--card))",color:PRIMARY,boxShadow:"0 1px 6px hsl(var(--foreground)/0.08)"}
                    :{color:"hsl(var(--muted-foreground))"}}>
                  {l}
                </button>
              ))}
            </div>
            {/* Search */}
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2"
                style={{color:"hsl(var(--muted-foreground))"}}/>
              <input value={search} onChange={e=>setSearch(e.target.value)}
                placeholder="Ҷустуҷӯ..."
                className="w-full text-xs rounded-xl border pl-9 pr-3 py-2 bg-transparent"
                style={{borderColor:"hsl(var(--border))",color:"hsl(var(--foreground))"}}/>
            </div>
          </div>
          {/* Category chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <PillChip active={activeCategory==="all"} onClick={()=>setActiveCategory("all")}
              label="Ҳама" count={totalCount} color={PRIMARY}/>
            {CATEGORIES.map(cat=>(
              <PillChip key={cat} active={activeCategory===cat}
                onClick={()=>setActiveCategory(cat)}
                label={cat} count={catCounts[cat]} color={CAT_META[cat].color}/>
            ))}
          </div>
        </div>
      )}

      {/* ── Main workspace ── */}
      <main className="flex-1 min-h-0 overflow-y-auto flex flex-col">
        {mainTab==="export" && (
          <>
            {exportMode==="single" && pickedDs && (
              <AcademicExportStepper ds={pickedDs} onBack={()=>setPickedKey(null)}/>
            )}
            {exportMode==="single" && !pickedDs && (
              <AcademicDatasetPicker datasets={filteredDatasets} selectedKeys={new Set()} multi={false} onToggle={handleToggle}/>
            )}
            {exportMode==="multi" && (
              <div className="flex flex-col">
                <AcademicDatasetPicker datasets={filteredDatasets} selectedKeys={selectedKeys} multi onToggle={handleToggle}/>
                {selectedKeys.size>0 && (
                  <div className="border-t" style={{borderColor:"hsl(var(--border))"}}>
                    <AcademicBulkPanel selectedKeys={selectedKeys} onClear={()=>setSelectedKeys(new Set())}/>
                  </div>
                )}
              </div>
            )}
          </>
        )}
        {mainTab==="history" && <AcademicHistoryPanel/>}
      </main>
    </div>
  );
}

function PillChip({ active, onClick, label, count, color }: {
  active:boolean; onClick:()=>void; label:string; count:number; color:string;
}) {
  return (
    <button onClick={onClick}
      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-semibold flex-none whitespace-nowrap transition-all hover:scale-[1.03]"
      style={{
        background:active?`${color}15`:"transparent",
        borderColor:active?color:"hsl(var(--border))",
        color:active?color:"hsl(var(--foreground))",
        boxShadow:active?`0 0 12px ${color}25`:"none",
      }}>
      {label}
      <span className="opacity-60" style={{fontSize:10}}>{count}</span>
    </button>
  );
}
