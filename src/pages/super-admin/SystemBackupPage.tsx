import { useState } from "react";
import { SmartCard, SmartBadge, SmartStatCard } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { 
  Database, Download, ShieldCheck, Clock, 
  RefreshCw, Server, HardDrive, AlertTriangle 
} from "lucide-react";
import { toast } from "sonner";

export default function SystemBackupPage() {
  const [backingUp, setBackingUp] = useState(false);

  const startBackup = () => {
    setBackingUp(true);
    setTimeout(() => {
      setBackingUp(false);
      toast.success("Нусхабардории база (Backup) бо муваффақият анҷом ёфт");
    }, 3000);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Server className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Нусхабардории система (Backups)</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <SmartStatCard label="Ҳаҷми захирашуда" value="4.8 GB" icon={HardDrive} tone="blue" />
        <SmartStatCard label="Охирин нусха" value="2 соат пеш" icon={Clock} tone="green" />
        <SmartStatCard label="Ҳолати сервер" value="Stable" icon={ShieldCheck} tone="green" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SmartCard title="Нусхабардории фаврӣ" number="01">
          <div className="p-6 space-y-6">
            <div className="flex items-center gap-4 p-4 rounded-2xl bg-indigo-50 border border-indigo-100">
              <div className="h-12 w-12 rounded-xl bg-white shadow-sm flex items-center justify-center">
                <Database className="h-6 w-6 text-indigo-600" />
              </div>
              <div className="flex-1">
                <div className="font-bold text-slate-800">Database SQL Dump</div>
                <div className="text-xs text-muted-foreground">Нусхаи пурраи базаи маълумот</div>
              </div>
              <Button 
                onClick={startBackup} 
                disabled={backingUp}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-700"
              >
                {backingUp ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
                {backingUp ? "Раванд..." : "Export SQL"}
              </Button>
            </div>

            <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100 opacity-60">
              <div className="h-12 w-12 rounded-xl bg-white shadow-sm flex items-center justify-center">
                <Server className="h-6 w-6 text-slate-400" />
              </div>
              <div className="flex-1">
                <div className="font-bold text-slate-800">Assets Backup (S3)</div>
                <div className="text-xs text-muted-foreground">Аксҳо ва файлҳои боргузоршуда</div>
              </div>
              <Button variant="outline" className="rounded-xl" disabled>
                <Download className="h-4 w-4 mr-2" /> Export
              </Button>
            </div>
          </div>
        </SmartCard>

        <SmartCard title="Таърихи нусхабардорӣ" number="02">
          <div className="p-4 space-y-3">
            {[
              { date: "28.04.2024 16:00", size: "124 MB", type: "Manual" },
              { date: "28.04.2024 00:00", size: "122 MB", type: "Auto" },
              { date: "27.04.2024 00:00", size: "121 MB", type: "Auto" },
            ].map((b, i) => (
              <div key={i} className="flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 transition-colors border-b border-slate-50 last:border-0">
                <div className="flex items-center gap-3">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  <span className="text-sm font-medium text-slate-700">{b.date}</span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-xs font-mono text-muted-foreground">{b.size}</span>
                  <SmartBadge variant={b.type === "Manual" ? "info" : "neutral"}>{b.type}</SmartBadge>
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0 rounded-full">
                    <Download className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </SmartCard>
      </div>

      <div className="bg-rose-50 border border-rose-100 rounded-3xl p-6 flex gap-4">
        <AlertTriangle className="h-6 w-6 text-rose-500 shrink-0" />
        <div>
          <h4 className="font-bold text-rose-900 mb-1 uppercase tracking-tight text-sm">Огоҳии муҳим</h4>
          <p className="text-xs text-rose-700 leading-relaxed font-medium">
            Нусхабардорӣ бояд мунтазам гузаронида шавад. Тавсия дода мешавад, ки нусхаҳои охиринро дар диски берунӣ ё сервери дигар нигоҳ доред. Дар сурати гум шудани маълумот, нусхабардории охирин воситаи ягонаи барқарорсозӣ мебошад.
          </p>
        </div>
      </div>
    </div>
  );
}
