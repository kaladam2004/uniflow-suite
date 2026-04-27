import { useState } from "react";
import { Sparkles, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";

export default function ViceDeanAISchedulePage() {
  const [groupId, setGroupId] = useState("");
  const [shift, setShift] = useState<"shift1" | "shift2">("shift1");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: groups } = useQuery({
    queryKey: ["groups-active"],
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, code, name").is("deleted_at", null).eq("is_active", true);
      return data ?? [];
    },
  });

  const { data: semesters } = useQuery({
    queryKey: ["semester-current"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type, is_current").eq("is_current", true).limit(1);
      return data ?? [];
    },
  });

  const generate = async () => {
    if (!groupId || !semesters?.[0]) return;
    setLoading(true); setError(null); setResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("ai-schedule-generate", {
        body: { group_id: groupId, semester_id: semesters[0].id, shift, weekdays: ["mon","tue","wed","thu","fri"] },
      });
      if (error) throw error;
      if (data?.error) setError(data.error); else setResult(data);
    } catch (e: any) {
      setError(e.message);
    } finally { setLoading(false); }
  };

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <div className="flex items-center gap-2 mb-3"><Sparkles className="h-5 w-5 text-primary" /><h2 className="text-lg font-semibold">AI Генератсияи ҷадвали дарс</h2></div>
        <p className="text-sm text-muted-foreground mb-4">AI бо назардошти бори муаллимон, синфхонаҳо ва конфликтҳо ҷадвали ҳафтаинаро месозад. Шумо метавонед онро тасдиқ ё таҳрир кунед.</p>
        <div className="grid gap-3 md:grid-cols-3">
          <select className="rounded-md border bg-background px-3 py-2 text-sm" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
            <option value="">— Гурӯҳро интихоб кунед —</option>
            {groups?.map((g: any) => <option key={g.id} value={g.id}>{g.code} ({g.name})</option>)}
          </select>
          <select className="rounded-md border bg-background px-3 py-2 text-sm" value={shift} onChange={(e) => setShift(e.target.value as any)}>
            <option value="shift1">Басти 1 (08:00–13:00)</option>
            <option value="shift2">Басти 2 (13:00–18:00)</option>
          </select>
          <Button onClick={generate} disabled={!groupId || loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Sparkles className="h-4 w-4 mr-2" />}
            Генератсия
          </Button>
        </div>
      </Card>

      {error && <Card className="p-4 border-destructive"><p className="text-sm text-destructive">{error}</p></Card>}

      {result && (
        <Card className="p-5">
          <h3 className="font-semibold mb-3">Натиҷаи AI</h3>
          {result.notes && <p className="text-sm text-muted-foreground mb-3">{result.notes}</p>}
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted text-left"><tr><th className="p-2">Рӯз</th><th className="p-2">Slot</th><th className="p-2">Фан</th><th className="p-2">Муаллим</th><th className="p-2">Хона</th><th className="p-2">Намуд</th></tr></thead>
              <tbody>
                {(result.lessons || []).map((l: any, i: number) => (
                  <tr key={i} className="border-b">
                    <td className="p-2">{l.weekday}</td>
                    <td className="p-2 font-mono text-xs">{l.time_slot_id?.slice(0,8)}</td>
                    <td className="p-2 font-mono text-xs">{l.subject_id?.slice(0,8)}</td>
                    <td className="p-2 font-mono text-xs">{l.teacher_id?.slice(0,8)}</td>
                    <td className="p-2 font-mono text-xs">{l.classroom_id?.slice(0,8)}</td>
                    <td className="p-2">{l.lesson_kind}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground mt-3">⚠️ Барои сабт кардан ин ҷадвалро аз модули "Ҷадвал" дастӣ тасдиқ кунед.</p>
        </Card>
      )}
    </div>
  );
}
