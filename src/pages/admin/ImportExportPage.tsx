import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SmartCard, SmartStatCard } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Download, FileText, Users, BarChart3, FileCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";

function downloadCsv(filename: string, rows: string[][]) {
  const content = rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob(["﻿" + content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

type ExportKey = "students" | "attendance" | "ratings" | "contracts";

export default function ImportExportPage() {
  const [loading, setLoading] = useState<ExportKey | null>(null);

  async function exportStudents() {
    setLoading("students");
    try {
      const { data } = await supabase
        .from("students")
        .select("student_id_number, course, status, study_form, study_basis, profile:profiles!students_profile_fkey(first_name, last_name, email, phone), group:groups(name), faculty:faculties(name_tg)")
        .is("deleted_at", null)
        .order("created_at");
      const rows = [["ID-рақам", "Ному насаб", "Гурӯҳ", "Факултет", "Курс", "Ҳолат", "Шакл", "Асос", "Email", "Телефон"]];
      for (const s of (data ?? []) as any[]) {
        rows.push([
          s.student_id_number ?? "",
          [s.profile?.last_name, s.profile?.first_name].filter(Boolean).join(" "),
          s.group?.name ?? "",
          s.faculty?.name_tg ?? "",
          String(s.course ?? ""),
          s.status ?? "",
          s.study_form ?? "",
          s.study_basis ?? "",
          s.profile?.email ?? "",
          s.profile?.phone ?? "",
        ]);
      }
      downloadCsv("donishjuyyon.csv", rows);
      toast.success(`${rows.length - 1} донишҷӯ содирот шуд`);
    } catch { toast.error("Хато"); }
    setLoading(null);
  }

  async function exportAttendance() {
    setLoading("attendance");
    try {
      const { data } = await supabase
        .from("attendance")
        .select("status, created_at, student:students!attendance_student_id_fkey(student_id_number, profile:profiles!students_profile_fkey(first_name, last_name))")
        .order("created_at", { ascending: false })
        .limit(5000);
      const rows = [["Донишҷӯ", "ID-рақам", "Ҳолат", "Сана"]];
      for (const a of (data ?? []) as any[]) {
        rows.push([
          [a.student?.profile?.last_name, a.student?.profile?.first_name].filter(Boolean).join(" "),
          a.student?.student_id_number ?? "",
          a.status ?? "",
          a.created_at ? new Date(a.created_at).toLocaleDateString("ru-RU") : "",
        ]);
      }
      downloadCsv("ishtirок.csv", rows);
      toast.success(`${rows.length - 1} сатр содирот шуд`);
    } catch { toast.error("Хато"); }
    setLoading(null);
  }

  async function exportRatings() {
    setLoading("ratings");
    try {
      const { data } = await supabase
        .from("ratings")
        .select("score, kind, created_at, student:students!ratings_student_id_fkey(student_id_number, profile:profiles!students_profile_fkey(first_name, last_name)), subject:subjects(name_tg)")
        .order("created_at", { ascending: false })
        .limit(5000);
      const rows = [["Донишҷӯ", "ID-рақам", "Фан", "Навъ", "Бал", "Сана"]];
      for (const r of (data ?? []) as any[]) {
        rows.push([
          [r.student?.profile?.last_name, r.student?.profile?.first_name].filter(Boolean).join(" "),
          r.student?.student_id_number ?? "",
          r.subject?.name_tg ?? "",
          r.kind ?? "",
          String(r.score ?? ""),
          r.created_at ? new Date(r.created_at).toLocaleDateString("ru-RU") : "",
        ]);
      }
      downloadCsv("reyting.csv", rows);
      toast.success(`${rows.length - 1} сатр содирот шуд`);
    } catch { toast.error("Хато"); }
    setLoading(null);
  }

  async function exportContracts() {
    setLoading("contracts");
    try {
      const { data } = await supabase
        .from("student_contracts")
        .select("contract_number, status, amount, paid_amount, balance_amount, contract_date, student:students!student_contracts_student_id_fkey(student_id_number, profile:profiles!students_profile_fkey(first_name, last_name), group:groups(name))")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      const rows = [["Донишҷӯ", "ID-рақам", "Гурӯҳ", "Шартнома №", "Ҳолат", "Маблағ", "Пардохт", "Бақия", "Сана"]];
      for (const c of (data ?? []) as any[]) {
        rows.push([
          [c.student?.profile?.last_name, c.student?.profile?.first_name].filter(Boolean).join(" "),
          c.student?.student_id_number ?? "",
          c.student?.group?.name ?? "",
          c.contract_number ?? "",
          c.status ?? "",
          String(c.amount ?? ""),
          String(c.paid_amount ?? ""),
          String(c.balance_amount ?? ""),
          c.contract_date ? new Date(c.contract_date).toLocaleDateString("ru-RU") : "",
        ]);
      }
      downloadCsv("shartnomaho.csv", rows);
      toast.success(`${rows.length - 1} шартнома содирот шуд`);
    } catch { toast.error("Хато"); }
    setLoading(null);
  }

  const exports = [
    { key: "students" as ExportKey,   label: "Донишҷӯён",     icon: Users,     desc: "Рӯйхати пурраи донишҷӯён",         fn: exportStudents   },
    { key: "attendance" as ExportKey, label: "Иштирок",        icon: BarChart3, desc: "Маълумоти ҳузур ва ғоибӣ",         fn: exportAttendance },
    { key: "ratings" as ExportKey,    label: "Рейтингҳо",      icon: FileText,  desc: "Ҳамаи баҳоҳои R1/R2/Имтиҳон",     fn: exportRatings    },
    { key: "contracts" as ExportKey,  label: "Шартномаҳо",     icon: FileCheck, desc: "Ҳолати шартномаҳои донишҷӯён",     fn: exportContracts  },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Download className="h-6 w-6 text-primary" />
        <div>
          <h2 className="text-xl font-bold">Маркази содирот</h2>
          <p className="text-sm text-muted-foreground">Содироти маълумот ба формати CSV</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {exports.map((e) => (
          <SmartStatCard key={e.key} label={e.label} value="CSV" icon={e.icon} tone="blue" />
        ))}
      </div>

      <SmartCard title="Содироти маълумот" number="01">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {exports.map((e) => {
            const Icon = e.icon;
            return (
              <div key={e.key} className="flex items-center justify-between rounded-lg border p-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-primary/10 p-2.5">
                    <Icon className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <div className="font-semibold text-sm">{e.label}</div>
                    <div className="text-xs text-muted-foreground">{e.desc}</div>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={loading === e.key}
                  onClick={e.fn}
                >
                  {loading === e.key ? (
                    <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4 mr-1" />
                  )}
                  Зеркашӣ
                </Button>
              </div>
            );
          })}
        </div>
      </SmartCard>
    </div>
  );
}
