import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { GraduationCap, ShieldCheck, Printer } from "lucide-react";

interface Props {
  studentId: string;
}

export function ProgressReportPrint({ studentId }: Props) {
  const { data: student } = useQuery({
    queryKey: ["print-student", studentId],
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select(`
          id, student_id_number, course,
          profile:profiles!students_profile_fkey(first_name, last_name, email),
          group:groups(name), 
          faculty:faculties(name_tg)
        `)
        .eq("id", studentId)
        .single();
      return data;
    }
  });

  const { data: ratings = [] } = useQuery({
    queryKey: ["print-ratings", studentId],
    queryFn: async () => {
      const { data } = await supabase.from("ratings").select("*, subject:subjects(name_tg)").eq("student_id", studentId);
      return data ?? [];
    }
  });

  const { data: attendance = [] } = useQuery({
    queryKey: ["print-attendance", studentId],
    queryFn: async () => {
      const { data } = await supabase.from("attendance").select("status").eq("student_id", studentId);
      return data ?? [];
    }
  });

  if (!student) return null;

  const present = attendance.filter(a => a.status === "present").length;
  const pct = attendance.length > 0 ? Math.round((present / attendance.length) * 100) : 0;

  return (
    <div className="bg-white p-12 max-w-[21cm] mx-auto min-h-[29.7cm] shadow-2xl print:shadow-none print:p-0">
      <div className="flex justify-between items-start border-b-2 border-slate-900 pb-8 mb-8">
        <div className="flex items-center gap-3">
          <div className="bg-slate-900 p-2 rounded-lg">
            <GraduationCap className="h-8 w-8 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tighter uppercase">Smart UMS</h1>
            <p className="text-[10px] font-bold text-slate-500 tracking-[0.3em]">University Management System</p>
          </div>
        </div>
        <div className="text-right">
          <h2 className="text-xl font-bold uppercase">Гузориши Пешрафт</h2>
          <p className="text-xs text-slate-500 font-mono">№ PR-{student.student_id_number}-{format(new Date(), "yyyyMMdd")}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-12 mb-12">
        <div className="space-y-4">
          <div>
            <label className="text-[9px] font-black uppercase text-slate-400">Донишҷӯ</label>
            <div className="text-lg font-black text-slate-900 uppercase">
              {student.profile?.last_name} {student.profile?.first_name}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[9px] font-black uppercase text-slate-400">ID Рақам</label>
              <div className="font-mono text-sm font-bold">{student.student_id_number}</div>
            </div>
            <div>
              <label className="text-[9px] font-black uppercase text-slate-400">Курс / Гурӯҳ</label>
              <div className="text-sm font-bold">{student.course}-ум курс / {student.group?.name}</div>
            </div>
          </div>
        </div>
        <div className="bg-slate-50 rounded-2xl p-6 border border-slate-100 flex flex-col justify-center items-center">
          <div className="text-[9px] font-black uppercase text-slate-400 mb-2">Нишондиҳандаи Умумӣ</div>
          <div className="text-5xl font-black text-slate-900">{pct}%</div>
          <div className="text-[10px] font-bold text-slate-500 mt-1 italic uppercase tracking-widest">Давомот</div>
        </div>
      </div>

      <div className="space-y-8">
        <section>
          <h3 className="text-sm font-black uppercase tracking-widest border-b border-slate-100 pb-2 mb-4">Натиҷаҳои Рейтинг (Р1 / Р2)</h3>
          <table className="w-full text-left">
            <thead>
              <tr className="text-[10px] font-black uppercase text-slate-400">
                <th className="py-2">Фанни таълимӣ</th>
                <th className="text-center">Рейтинг 1</th>
                <th className="text-center">Рейтинг 2</th>
                <th className="text-center">Миёна</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {Object.entries(ratings.reduce<Record<string, any>>((a, r) => {
                if (!a[r.subject_id]) a[r.subject_id] = { name: r.subject?.name_tg };
                a[r.subject_id][r.kind] = r.score; return a;
              }, {})).map(([k, row]) => (
                <tr key={k} className="text-sm">
                  <td className="py-4 font-bold text-slate-800">{row.name}</td>
                  <td className="text-center font-mono">{row.R1 ?? "—"}</td>
                  <td className="text-center font-mono">{row.R2 ?? "—"}</td>
                  <td className="text-center">
                    <span className="bg-slate-100 px-2 py-1 rounded font-bold text-xs">
                      {row.R1 && row.R2 ? Math.round((row.R1 + row.R2) / 2) : row.R1 || row.R2 || "—"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="mt-auto pt-12">
          <div className="flex justify-between items-end border-t border-dashed border-slate-200 pt-12">
            <div>
              <p className="text-[9px] font-bold text-slate-400 italic">Санаи интишор: {format(new Date(), "dd.MM.yyyy HH:mm")}</p>
              <p className="text-[9px] font-bold text-slate-400">Ин санади электронӣ буда, бидуни имзо эътибор дорад.</p>
            </div>
            <div className="flex flex-col items-center">
              <div className="h-16 w-16 opacity-10 mb-2">
                <ShieldCheck className="h-full w-full" />
              </div>
              <p className="text-[8px] font-black uppercase tracking-widest text-slate-300">Verified by Smart UMS</p>
            </div>
          </div>
        </section>
      </div>

      <div className="fixed bottom-8 right-8 print:hidden">
        <button 
          onClick={() => window.print()}
          className="bg-slate-900 text-white h-14 w-14 rounded-full shadow-2xl flex items-center justify-center hover:scale-110 transition-transform"
        >
          <Printer className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
}
