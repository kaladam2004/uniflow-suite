import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Database, Download, ShieldCheck, Clock,
  RefreshCw, Server, HardDrive, AlertTriangle,
  CheckCircle2, Activity, Wifi,
} from "lucide-react";
import { toast } from "sonner";

const BACKUP_HISTORY = [
  { date: "2026-06-29 22:00", size: "128 MB", type: "Автоматӣ" },
  { date: "2026-06-29 04:00", size: "126 MB", type: "Автоматӣ" },
  { date: "2026-06-28 22:00", size: "125 MB", type: "Автоматӣ" },
  { date: "2026-06-27 14:33", size: "122 MB", type: "Дастӣ"    },
  { date: "2026-06-27 04:00", size: "121 MB", type: "Автоматӣ" },
];

export default function SystemBackupPage() {
  const [backingUp,   setBackingUp]   = useState(false);
  const [downloading, setDownloading] = useState(false);

  const startBackup = () => {
    setBackingUp(true);
    setTimeout(() => { setBackingUp(false); toast.success("Нусхабардории база бомуваффақият анҷом ёфт"); }, 3500);
  };

  const downloadBackup = () => {
    setDownloading(true);
    setTimeout(() => { setDownloading(false); toast.success("Нусхаи охирин боргиришт шуд"); }, 2000);
  };

  return (
    <div className="w-full space-y-5">
      {/* Сарлавҳа */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest mb-0.5"
            style={{ color: "hsl(var(--muted-foreground))" }}>Система</p>
          <h1 className="text-[22px] font-bold tracking-tight"
            style={{ color: "hsl(var(--foreground))" }}>Нусхабардорӣ (Backup)</h1>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold"
          style={{ background: "hsl(142 71% 45% / 0.08)", color: "hsl(142 71% 34%)", border: "1px solid hsl(142 71% 45% / 0.2)" }}>
          <Activity className="h-3.5 w-3.5" />Supabase PostgreSQL
        </div>
      </div>

      {/* Картҳои статус */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: HardDrive,   label: "Ҳаҷми умумӣ",  val: "4.8 GB",     col: "hsl(221 83% 44%)" },
          { icon: Clock,       label: "Охирин нусха",  val: "2 соат пеш", col: "hsl(142 71% 34%)" },
          { icon: ShieldCheck, label: "Ҳолати сервер", val: "Устувор",    col: "hsl(142 71% 34%)" },
          { icon: Wifi,        label: "Пайвастшавӣ",   val: "Фаъол",      col: "hsl(262 83% 46%)" },
        ].map((s, i) => (
          <div key={i} className="px-4 py-3 rounded-2xl flex items-center gap-3"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: `${s.col}18` }}>
              <s.icon className="h-4 w-4" style={{ color: s.col }} />
            </div>
            <div>
              <p className="text-[14px] font-bold leading-tight" style={{ color: s.col }}>{s.val}</p>
              <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Асосӣ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* Нусхабардории фаврӣ */}
        <div className="rounded-2xl p-5 space-y-4"
          style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4" style={{ color: "hsl(var(--primary))" }} />
            <h2 className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Нусхабардории фаврӣ</h2>
          </div>

          {/* SQL */}
          <div className="flex items-center gap-4 p-4 rounded-2xl"
            style={{ background: "hsl(var(--primary)/0.06)", border: "1px solid hsl(var(--primary)/0.15)" }}>
            <div className="h-11 w-11 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
              <Database className="h-5 w-5" style={{ color: "hsl(var(--primary))" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Database SQL Dump</p>
              <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>Нусхаи пурраи базаи маълумот</p>
            </div>
            <Button onClick={startBackup} disabled={backingUp} size="sm" className="h-9 rounded-xl gap-1.5 text-[12px] flex-shrink-0">
              {backingUp
                ? <><RefreshCw className="h-3.5 w-3.5 animate-spin" />Раванд...</>
                : <><Database className="h-3.5 w-3.5" />Сохт кун</>}
            </Button>
          </div>

          {/* Assets — disabled */}
          <div className="flex items-center gap-4 p-4 rounded-2xl opacity-50"
            style={{ background: "hsl(var(--muted)/0.3)", border: "1px solid hsl(var(--border))" }}>
            <div className="h-11 w-11 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
              <Server className="h-5 w-5" style={{ color: "hsl(var(--muted-foreground))" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Assets Backup (Storage)</p>
              <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>Аксҳо ва файлҳои боргузоришуда</p>
            </div>
            <Button variant="outline" size="sm" disabled className="h-9 rounded-xl text-[12px] flex-shrink-0">
              Дастрас нест
            </Button>
          </div>

          {/* Огоҳӣ */}
          <div className="flex items-start gap-2.5 p-3 rounded-xl"
            style={{ background: "hsl(45 93% 47% / 0.08)", border: "1px solid hsl(45 93% 47% / 0.2)" }}>
            <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" style={{ color: "hsl(38 92% 32%)" }} />
            <p className="text-[11.5px] leading-relaxed" style={{ color: "hsl(38 92% 32%)" }}>
              Нусхабардорӣ дар Supabase автоматӣ иҷро мешавад. Ин амалиёт нусхаи иловагии дастиро сохта мегирад.
            </p>
          </div>
        </div>

        {/* Таърих */}
        <div className="rounded-2xl overflow-hidden"
          style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center justify-between px-5 py-4"
            style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
              <h2 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Таърихи нусхаҳо</h2>
            </div>
            <Button variant="outline" size="sm" onClick={downloadBackup} disabled={downloading}
              className="h-8 rounded-xl gap-1.5 text-[12px]">
              {downloading
                ? <><RefreshCw className="h-3.5 w-3.5 animate-spin" />Боргиришт...</>
                : <><Download className="h-3.5 w-3.5" />Охирин</>}
            </Button>
          </div>

          <div>
            {BACKUP_HISTORY.map((b, i) => (
              <div key={i} className="group flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-[hsl(var(--accent)/0.5)]"
                style={i < BACKUP_HISTORY.length - 1 ? { borderBottom: "1px solid hsl(var(--border))" } : {}}>
                <div className="h-8 w-8 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: "hsl(142 71% 45% / 0.1)" }}>
                  <CheckCircle2 className="h-4 w-4" style={{ color: "hsl(142 71% 34%)" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[12.5px] font-medium" style={{ color: "hsl(var(--foreground))" }}>{b.date}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{b.size}</span>
                    <span className="h-1 w-1 rounded-full" style={{ background: "hsl(var(--muted-foreground)/0.4)" }} />
                    <span className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{b.type}</span>
                  </div>
                </div>
                <button className="h-7 w-7 rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all hover:bg-[hsl(var(--accent))]">
                  <Download className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Ҷадвали автоматикӣ */}
      <div className="rounded-2xl p-5"
        style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <h2 className="text-[14px] font-bold mb-4" style={{ color: "hsl(var(--foreground))" }}>
          Ҷадвали нусхабардории автоматӣ
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { time: "04:00 субҳ", freq: "Ҳаррӯза", keep: "7 рӯз"   },
            { time: "Душанбе",    freq: "Ҳафтагӣ",  keep: "4 ҳафта" },
            { time: "1-уми моҳ",  freq: "Моҳона",   keep: "12 моҳ"  },
          ].map((s, i) => (
            <div key={i} className="px-4 py-3.5 rounded-2xl"
              style={{ background: "hsl(var(--muted)/0.3)", border: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-2 mb-2">
                <RefreshCw className="h-3.5 w-3.5" style={{ color: "hsl(var(--primary))" }} />
                <span className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{s.freq}</span>
              </div>
              <p className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Вақт: {s.time}</p>
              <p className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Нигоҳдорӣ: {s.keep}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
