import { useState } from "react";
import { SmartBadge, SmartStatCard } from "@/components/smart";
import { Button } from "@/components/ui/button";
import {
  Upload, Download, FileSpreadsheet, Users, BookOpen,
  Database, AlertCircle, CheckCircle2, RefreshCw,
} from "lucide-react";
import { toast } from "sonner";

export default function ImportCenterPage() {
  const [uploading, setUploading] = useState<string | null>(null);

  const modules = [
    { id: "students", name: "Донишҷӯён",       icon: Users,         count: 4200, last_sync: "2 соат пеш" },
    { id: "teachers", name: "Омӯзгорон",         icon: Users,         count: 280,  last_sync: "1 рӯз пеш"  },
    { id: "subjects", name: "Фанҳо",             icon: BookOpen,      count: 156,  last_sync: "1 ҳафта пеш" },
    { id: "buildings",name: "Хобгоҳҳо/Биноҳо",  icon: Database,      count: 12,   last_sync: "—"           },
  ];

  const handleImport = (id: string) => {
    setUploading(id);
    setTimeout(() => {
      setUploading(null);
      toast.success(`Маълумоти '${id}' бо муваффақият ворид шуд`);
    }, 2000);
  };

  return (
    <div className="w-full space-y-5">
      {/* Сарлавҳа */}
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest mb-0.5"
          style={{ color: "hsl(var(--muted-foreground))" }}>Маъмурият</p>
        <h1 className="text-[22px] font-bold tracking-tight"
          style={{ color: "hsl(var(--foreground))" }}>Маркази воридоти маълумот</h1>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <SmartStatCard label="Ҳаҷми база"         value="1.2 GB"  icon={Database}      tone="blue"  />
        <SmartStatCard label="Воридоти охирин"    value="Имрӯз"   icon={FileSpreadsheet} tone="green" />
        <SmartStatCard label="Хатои синхронизатсия" value="0"    icon={AlertCircle}    tone="rose"  />
        <SmartStatCard label="Тасдиқи маълумот"  value="Фаъол"   icon={CheckCircle2}   tone="green" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Модулҳои воридотӣ */}
        <div className="rounded-2xl overflow-hidden"
          style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-2 px-5 py-4"
            style={{ borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--muted)/0.3)" }}>
            <RefreshCw className="h-4 w-4" style={{ color: "hsl(var(--primary))" }} />
            <h2 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Модулҳои воридотӣ</h2>
          </div>
          <div className="p-4 space-y-3">
            {modules.map((m) => (
              <div key={m.id}
                className="flex items-center justify-between p-4 rounded-2xl transition-all"
                style={{ background: "hsl(var(--muted)/0.3)", border: "1px solid hsl(var(--border))" }}>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
                    <m.icon className="h-5 w-5" style={{ color: "hsl(var(--muted-foreground))" }} />
                  </div>
                  <div>
                    <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{m.name}</p>
                    <p className="text-[10px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>
                      Total: {m.count} records · {m.last_sync}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="h-8 rounded-lg text-[10px] font-bold uppercase"
                    onClick={() => handleImport(m.id)} disabled={!!uploading}>
                    {uploading === m.id ? "Боргузорӣ..." : <><Upload className="h-3 w-3 mr-1.5" />Import</>}
                  </Button>
                  <Button variant="ghost" size="sm" className="h-8 rounded-lg text-[10px] font-bold uppercase">
                    <Download className="h-3 w-3 mr-1.5" />Template
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Танзимоти синхронизатсия */}
        <div className="rounded-2xl overflow-hidden"
          style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-2 px-5 py-4"
            style={{ borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--muted)/0.3)" }}>
            <Database className="h-4 w-4" style={{ color: "hsl(var(--primary))" }} />
            <h2 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Танзимоти Синхронизатсия</h2>
          </div>
          <div className="p-4 space-y-4">
            <div className="flex items-start gap-3 px-4 py-3.5 rounded-2xl"
              style={{ background: "hsl(38 92% 50% / 0.08)", border: "1px solid hsl(38 92% 50% / 0.2)" }}>
              <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" style={{ color: "hsl(38 86% 32%)" }} />
              <p className="text-[12px] leading-relaxed" style={{ color: "hsl(38 86% 32%)" }}>
                Пеш аз ворид кардани маълумот, боварӣ ҳосил кунед, ки файли Excel ба қолаби стандартии Smart UMS мувофиқат мекунад. Воридоти нодуруст метавонад ба кори базаи маълумот таъсир расонад.
              </p>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-4 rounded-2xl"
                style={{ background: "hsl(var(--muted)/0.3)", border: "1px solid hsl(var(--border))" }}>
                <div>
                  <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Синхронизатсияи автоматии API</p>
                  <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳар 24 соат аз базаи марказӣ</p>
                </div>
                <SmartBadge variant="success">Фаъол</SmartBadge>
              </div>
              <div className="flex items-center justify-between p-4 rounded-2xl opacity-60"
                style={{ background: "hsl(var(--muted)/0.3)", border: "1px solid hsl(var(--border))" }}>
                <div>
                  <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Синхронизатсия бо 1С</p>
                  <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>Пардохтҳо ва молия</p>
                </div>
                <SmartBadge variant="neutral">Хомӯш</SmartBadge>
              </div>
            </div>
            <Button className="w-full h-11 rounded-2xl font-bold uppercase tracking-widest text-[11px] gap-2">
              <RefreshCw className="h-4 w-4" />
              Оғози синхронизатсияи пурра
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
