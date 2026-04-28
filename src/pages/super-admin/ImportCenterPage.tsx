import { useState } from "react";
import { SmartCard, SmartBadge, SmartStatCard } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { 
  Upload, Download, FileSpreadsheet, Users, BookOpen, 
  Database, AlertCircle, CheckCircle2, RefreshCw 
} from "lucide-react";
import { toast } from "sonner";

export default function ImportCenterPage() {
  const [uploading, setUploading] = useState<string | null>(null);

  const modules = [
    { id: "students", name: "Донишҷӯён", icon: Users, count: 4200, last_sync: "2 соат пеш" },
    { id: "teachers", name: "Омӯзгорон", icon: Users, count: 280, last_sync: "1 рӯз пеш" },
    { id: "subjects", name: "Фанҳо", icon: BookOpen, count: 156, last_sync: "1 ҳафта пеш" },
    { id: "buildings", name: "Хобгоҳҳо/Биноҳо", icon: Database, count: 12, last_sync: "—" },
  ];

  const handleImport = (id: string) => {
    setUploading(id);
    setTimeout(() => {
      setUploading(null);
      toast.success(`Маълумоти '${id}' бо муваффақият ворид шуд`);
    }, 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <RefreshCw className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Маркази воридоти маълумот</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <SmartStatCard label="Ҳаҷми база" value="1.2 GB" icon={Database} tone="blue" />
        <SmartStatCard label="Воридоти охирин" value="Имрӯз" icon={FileSpreadsheet} tone="green" />
        <SmartStatCard label="Хатои синхронизатсия" value="0" icon={AlertCircle} tone="rose" />
        <SmartStatCard label="Тасдиқи маълумот" value="Active" icon={CheckCircle2} tone="green" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SmartCard title="Модулҳои воридотӣ" number="01">
          <div className="p-4 space-y-4">
            {modules.map((m) => (
              <div key={m.id} className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-100 group hover:border-primary/20 transition-all">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-white shadow-sm flex items-center justify-center">
                    <m.icon className="h-5 w-5 text-slate-400 group-hover:text-primary transition-colors" />
                  </div>
                  <div>
                    <div className="font-bold text-slate-800">{m.name}</div>
                    <div className="text-[10px] text-muted-foreground uppercase tracking-widest font-mono">Total: {m.count} records</div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="h-8 rounded-lg text-[10px] font-bold uppercase" onClick={() => handleImport(m.id)} disabled={!!uploading}>
                    {uploading === m.id ? "Боргузорӣ..." : <><Upload className="h-3 w-3 mr-1.5" /> Import</>}
                  </Button>
                  <Button variant="ghost" size="sm" className="h-8 rounded-lg text-[10px] font-bold uppercase">
                    <Download className="h-3 w-3 mr-1.5" /> Template
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </SmartCard>

        <SmartCard title="Танзимоти Синхронизатсия" number="02">
          <div className="p-4 space-y-6">
            <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4 flex gap-3">
              <AlertCircle className="h-5 w-5 text-amber-500 shrink-0" />
              <div className="text-xs text-amber-800 leading-relaxed font-medium">
                Пеш аз ворид кардани маълумот, боварӣ ҳосил кунед, ки файли Excel ба қолаби (template) стандартии Smart UMS мувофиқат мекунад. Воридоти нодуруст метавонад ба кори базаи маълумот таъсир расонад.
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-2xl bg-white border border-slate-100 shadow-sm">
                <div>
                  <div className="font-bold text-sm">Синхронизатсияи автоматии API</div>
                  <div className="text-[10px] text-muted-foreground">Ҳар 24 соат аз базаи марказӣ</div>
                </div>
                <SmartBadge variant="success">Active</SmartBadge>
              </div>
              
              <div className="flex items-center justify-between p-4 rounded-2xl bg-white border border-slate-100 shadow-sm opacity-60">
                <div>
                  <div className="font-bold text-sm">Синхронизатсия бо 1С</div>
                  <div className="text-[10px] text-muted-foreground">Пардохтҳо ва молия</div>
                </div>
                <SmartBadge variant="neutral">Disabled</SmartBadge>
              </div>
            </div>

            <Button className="w-full h-12 rounded-2xl bg-slate-900 hover:bg-black font-bold uppercase tracking-widest text-[10px]">
              Оғози синхронизатсияи пурра
            </Button>
          </div>
        </SmartCard>
      </div>
    </div>
  );
}
