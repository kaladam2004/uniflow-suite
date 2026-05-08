import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Archive, FileText, Layers, Search } from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { SmartCard, SmartStatCard, SmartBadge, SmartEmptyState } from "@/components/smart";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";

export default function RegistrarArchivesPage() {
  const [search, setSearch] = useState("");

  const { data: records = [], isLoading } = useQuery({
    queryKey: ["registrar-archives"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("archive_records")
        .select("id, title, description, document_type, created_at")
        .order("created_at", { ascending: false })
        .limit(1000);
      if (error) throw error;
      return data ?? [];
    },
  });

  const docTypes = new Set((records as any[]).map((r) => r.document_type).filter(Boolean)).size;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return records as any[];
    return (records as any[]).filter((r) =>
      [r.title, r.description, r.document_type].some((v) => String(v ?? "").toLowerCase().includes(q))
    );
  }, [records, search]);

  return (
    <div className="space-y-5">
      <div className="smart-card relative overflow-hidden bg-gradient-to-r from-[hsl(var(--sm-navy))] to-[hsl(var(--sm-navy-soft))] text-white">
        <div className="relative z-10 p-6">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider opacity-80">
            <Archive className="h-3.5 w-3.5" /> Дафтари сабт · Бойгонӣ
          </div>
          <h2 className="mt-1 text-2xl font-bold">Бойгонии электронӣ</h2>
          <p className="text-sm opacity-80 mt-1">Ҳамаи ҳуҷҷатҳои бойгонӣшуда</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <SmartStatCard label="Ҷамъи ҳуҷҷатҳо" value={isLoading ? "—" : records.length} icon={FileText} tone="blue" />
        <SmartStatCard label="Навъҳои ҳуҷҷат" value={isLoading ? "—" : docTypes} icon={Layers} tone="violet" />
        <SmartStatCard label="Натиҷаи ҷустуҷӯ" value={isLoading ? "—" : filtered.length} icon={Search} tone="amber" />
      </div>

      <SmartCard
        title="Рӯйхати ҳуҷҷатҳо"
        number="01"
        description={`${filtered.length} аз ${records.length}`}
      >
        <div className="mb-3 relative max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[hsl(var(--sm-text-muted))]" />
          <Input
            placeholder="Ҷустуҷӯ аз рӯи сарлавҳа, тавсиф, навъ..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9 text-sm"
          />
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full rounded-lg" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <SmartEmptyState
            icon={Archive}
            title="Ҳуҷҷат ёфт нашуд"
            description={search ? "Бо ин ҷустуҷӯ ҳеҷ ҳуҷҷат пайдо нашуд" : "Дар бойгонӣ ҳоло ягон ҳуҷҷат нест"}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="smart-table">
              <thead>
                <tr>
                  <th style={{ width: 40 }}>№</th>
                  <th>Сарлавҳа</th>
                  <th>Тавсиф</th>
                  <th>Навъ</th>
                  <th style={{ width: 110 }}>Сана</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((rec: any, i: number) => (
                  <tr key={rec.id}>
                    <td className="text-[hsl(var(--sm-text-muted))]">{i + 1}</td>
                    <td className="font-medium">{rec.title ?? "—"}</td>
                    <td className="text-[12.5px] text-[hsl(var(--sm-text-muted))] max-w-[280px] truncate">
                      {rec.description ?? "—"}
                    </td>
                    <td>
                      {rec.document_type ? (
                        <SmartBadge variant="info">{rec.document_type}</SmartBadge>
                      ) : "—"}
                    </td>
                    <td className="text-[11.5px] text-[hsl(var(--sm-text-muted))]">
                      {rec.created_at ? format(new Date(rec.created_at), "dd.MM.yyyy") : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SmartCard>
    </div>
  );
}
