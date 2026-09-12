import { useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Download as DownloadIcon, Search } from "lucide-react";
import { DatasetPicker } from "../admin/data-exchange/components/DatasetPicker";
import { ExportStepper } from "../admin/data-exchange/components/ExportStepper";
import { DOMAINS } from "../admin/data-exchange/registry/domains";
import { EXPORT_DATASETS } from "../admin/data-exchange/registry/exportDatasets";
import type { DomainKey } from "../admin/data-exchange/registry/types";

// Мо маҷмӯаҳои воқеиро аз феҳристи глобалии система интихоб мекунем, ки ба Декан дахл доранд.
const DEAN_ALLOWED_DATASETS = [
  "students", 
  "student_orders",
  "parent_students",
  "groups", 
  "departments", 
  "classrooms",
  "schedule_lessons",
  "subjects",
  "curriculum_plans", 
  "ratings",
  "attendance", 
  "exams",
  "final_results",
  "transcripts",
  "student_contracts",
  "teacher_profiles"
];

export default function DeanReportsPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id;
  
  const [mainTab, setMainTab] = useState<"export">("export");
  const [activeDomain, setActiveDomain] = useState<DomainKey | "all">("all");
  const [pickedDatasetKey, setPickedDatasetKey] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const deanDatasets = useMemo(() => {
    return EXPORT_DATASETS.filter(d => DEAN_ALLOWED_DATASETS.includes(d.key));
  }, []);

  const usedDomains = useMemo(() => {
    const keys = new Set(deanDatasets.map(d => d.domain));
    return DOMAINS.filter(d => keys.has(d.key));
  }, [deanDatasets]);

  const filteredDatasets = useMemo(() => {
    let list = deanDatasets;
    if (activeDomain !== "all") {
      list = list.filter(d => d.domain === activeDomain);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(d => d.label.toLowerCase().includes(q) || d.desc.toLowerCase().includes(q));
    }
    return list;
  }, [deanDatasets, activeDomain, searchQuery]);

  const pickedDataset = pickedDatasetKey ? deanDatasets.find(d => d.key === pickedDatasetKey) ?? null : null;

  if (!facultyId) return null;

  return (
    <div className="-mx-4 md:-mx-7 -my-5 md:-my-7 flex flex-col animate-in fade-in zoom-in-95 duration-500" style={{ height: "calc(100vh - 56px)", background: "hsl(var(--background))", overflow: "hidden" }}>
      
      {/* Header */}
      <header className="flex-none px-6 py-4 border-b" style={{ borderColor: "hsl(var(--border))" }}>
        <h1 className="text-base font-semibold" style={{ color: "hsl(var(--foreground))" }}>Маркази мубодилаи маълумот</h1>
        <p className="text-xs mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
          {deanDatasets.length} маҷмӯа барои содирот
        </p>
      </header>

      {/* Toolbar: tabs */}
      <div className="flex-none px-6 border-b flex items-center gap-1" style={{ borderColor: "hsl(var(--border))" }}>
        {([
          ["export", DownloadIcon, "Содирот"],
        ] as const).map(([key, Icon, label]) => (
          <button key={key} onClick={() => setMainTab(key as any)}
            className="flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium transition-colors"
            style={{
              color: mainTab === key ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))",
              borderBottom: mainTab === key ? "2px solid hsl(var(--primary))" : "2px solid transparent",
            }}>
            <Icon size={14} />{label}
          </button>
        ))}
      </div>

      {/* Toolbar: filter */}
      {!pickedDataset && (
        <div className="flex-none px-6 py-3 border-b space-y-2.5" style={{ borderColor: "hsl(var(--border))" }}>
          <div className="flex items-center gap-2 flex-wrap">
            <select className="text-xs rounded-lg border px-2.5 py-2 bg-transparent font-medium" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>
              <option>Якто (муфассал)</option>
            </select>
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: "hsl(var(--muted-foreground))" }} />
              <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Ҷустуҷӯи маҷмӯа..."
                className="w-full text-xs rounded-lg border pl-8 pr-3 py-2 bg-transparent" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} />
            </div>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <Chip active={activeDomain === "all"} onClick={() => setActiveDomain("all")} label="Ҳама" count={deanDatasets.length} />
            {usedDomains.map(d => (
              <Chip key={d.key} active={activeDomain === d.key} onClick={() => setActiveDomain(d.key)} 
                    label={d.label} count={deanDatasets.filter(x => x.domain === d.key).length} 
                    color={d.color} icon={d.icon} />
            ))}
          </div>
        </div>
      )}

      {/* Main workspace */}
      <main className="flex-1 min-h-0 overflow-y-auto flex flex-col">
        {pickedDataset ? (
          <ExportStepper dataset={pickedDataset} onBack={() => setPickedDatasetKey(null)} />
        ) : (
          <DatasetPicker 
            title={activeDomain === "all" ? "Ҳамаи маҷмӯаҳо" : usedDomains.find(d => d.key === activeDomain)?.label || ""} 
            icon={activeDomain === "all" ? DownloadIcon : usedDomains.find(d => d.key === activeDomain)?.icon || DownloadIcon} 
            color={activeDomain === "all" ? "hsl(var(--primary))" : usedDomains.find(d => d.key === activeDomain)?.color || ""} 
            datasets={filteredDatasets} 
            selectedKeys={new Set()} 
            multi={false} 
            onToggle={(key) => setPickedDatasetKey(key)} 
          />
        )}
      </main>
    </div>
  );
}

function Chip({ active, onClick, label, count, color, icon: Icon }: {
  active: boolean; onClick: () => void; label: string; count: number; color?: string; icon?: React.ElementType;
}) {
  const c = color ?? "hsl(var(--primary))";
  return (
    <button onClick={onClick} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium flex-none whitespace-nowrap"
      style={{ background: active ? `${c}15` : "transparent", borderColor: active ? c : "hsl(var(--border))", color: active ? c : "hsl(var(--foreground))" }}>
      {Icon && <Icon size={11} />}{label}
      <span className="text-xs" style={{ fontSize: 10, opacity: 0.7 }}>{count}</span>
    </button>
  );
}
