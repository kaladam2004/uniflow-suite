import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "react-router-dom";
import { BookOpen, Download, Users, Search, Sparkles, BookMarked, Clock } from "lucide-react";
import { SmartCard, SmartStatCard, SmartBadge } from "@/components/smart";
import { Input } from "@/components/ui/input";

export default function LibrarianLoansPage() {
  const [search, setSearch] = useState("");

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ["librarian-loans"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("book_download_logs")
        .select("id, downloaded_at, book:books(title, author, language), profile:profiles(first_name, last_name, role)")
        .order("downloaded_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data ?? [];
    },
  });

  const filtered = (logs as any[]).filter((l) => {
    if (!search) return true;
    const name = `${l.profile?.last_name ?? ""} ${l.profile?.first_name ?? ""}`.toLowerCase();
    const title = (l.book?.title ?? "").toLowerCase();
    const q = search.toLowerCase();
    return name.includes(q) || title.includes(q);
  });

  const uniqueBooks    = new Set((logs as any[]).map((l) => l.book?.title)).size;
  const uniqueReaders  = new Set((logs as any[]).map((l) => l.profile?.first_name + l.profile?.last_name)).size;

  const ROLE_LABEL: Record<string, string> = {
    student: "Донишҷӯ", teacher: "Омӯзгор", librarian: "Китобдор",
    dean: "Декан", admin: "Маъмур", super_admin: "Супер-маъмур",
  };

  return (
    <div className="space-y-5">
      {/* Hero */}
      <div className="smart-card relative overflow-hidden bg-gradient-to-r from-[hsl(var(--sm-navy))] to-[hsl(var(--sm-navy-soft))] text-white">
        <div className="relative z-10 p-6 flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider opacity-80">
              <Sparkles className="h-3.5 w-3.5" /> Китобхона · Зеркашиҳо
            </div>
            <h2 className="mt-1 text-2xl font-bold">Таърихи зеркашии китобҳо</h2>
            <p className="text-sm opacity-80 mt-1">Рӯйхати пурраи боргиришҳои PDF-китобҳо</p>
          </div>
          <Link to="/librarian/catalog" className="smart-pill bg-white/10 hover:bg-white/20 text-white border-white/20">
            <BookMarked className="h-3.5 w-3.5 mr-1" /> Каталог
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <SmartStatCard label="Ҷамъи зеркашиҳо" value={logs.length}    icon={Download} tone="green"  />
        <SmartStatCard label="Китобҳои беназир" value={uniqueBooks}    icon={BookOpen}  tone="blue"   />
        <SmartStatCard label="Хонандагони беназир" value={uniqueReaders} icon={Users}   tone="violet" />
      </div>

      {/* Table */}
      <SmartCard title="Рӯйхати зеркашиҳо" number="01" flush>
        <div className="px-4 pt-3 pb-2 border-b border-[hsl(var(--sm-border))]">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[hsl(var(--sm-text-muted))]" />
            <Input
              placeholder="Китоб ё хонандаро ҷустуҷӯ кунед..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9 text-sm"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="py-10 text-center text-[12.5px] text-[hsl(var(--sm-text-muted))]">Боркунӣ...</div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <Download className="h-10 w-10 text-[hsl(var(--sm-text-subtle))]" />
            <p className="text-sm text-[hsl(var(--sm-text-muted))]">Зеркашӣ ёфт нашуд</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="smart-table">
              <thead>
                <tr>
                  <th style={{ width: 40 }}>№</th>
                  <th>Китоб</th>
                  <th>Хонанда</th>
                  <th>Нақш</th>
                  <th>Забон</th>
                  <th className="text-right" style={{ width: 160 }}>Сана ва вақт</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 200).map((log: any, i) => (
                  <tr key={log.id}>
                    <td className="text-[hsl(var(--sm-text-muted))]">{i + 1}</td>
                    <td>
                      <div className="font-medium">{log.book?.title ?? "—"}</div>
                      {log.book?.author && (
                        <div className="text-[11.5px] text-[hsl(var(--sm-text-muted))]">{log.book.author}</div>
                      )}
                    </td>
                    <td className="font-medium">
                      {log.profile
                        ? `${log.profile.last_name ?? ""} ${log.profile.first_name ?? ""}`.trim() || "—"
                        : "—"}
                    </td>
                    <td>
                      {log.profile?.role ? (
                        <SmartBadge variant="info">{ROLE_LABEL[log.profile.role] ?? log.profile.role}</SmartBadge>
                      ) : "—"}
                    </td>
                    <td>
                      {log.book?.language && (
                        <SmartBadge variant="neutral">{log.book.language.toUpperCase()}</SmartBadge>
                      )}
                    </td>
                    <td className="text-right">
                      <span className="inline-flex items-center gap-1 text-[11.5px] text-[hsl(var(--sm-text-muted))]">
                        <Clock className="h-3 w-3" />
                        {log.downloaded_at
                          ? new Date(log.downloaded_at).toLocaleString("ru-RU", {
                              day: "2-digit", month: "2-digit", year: "numeric",
                              hour: "2-digit", minute: "2-digit",
                            })
                          : "—"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length > 200 && (
              <p className="px-4 py-2 text-xs text-[hsl(var(--sm-text-muted))]">
                Фақат 200 аввали {filtered.length} натиҷа нишон дода мешавад
              </p>
            )}
          </div>
        )}
      </SmartCard>
    </div>
  );
}
