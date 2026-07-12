import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { fetchSystemHealth, fetchStorageStats, type HealthStats, type BucketStat } from "../lib/api";
import { StatCard, SectionCard, Loading, Empty, Badge } from "./shared";

const EDGE_FUNCTIONS: { name: string; verifyJwt: boolean }[] = [
  { name: "admin-create-student", verifyJwt: true },
  { name: "admin-manage-user", verifyJwt: true },
  { name: "ai-assistant", verifyJwt: true },
  { name: "ai-chat", verifyJwt: true },
  { name: "ai-ops-status", verifyJwt: true },
  { name: "ai-quiz-generate", verifyJwt: true },
  { name: "ai-quiz-grade", verifyJwt: true },
  { name: "ai-schedule-generate", verifyJwt: true },
  { name: "ai-schedule-validate", verifyJwt: true },
  { name: "library-chat", verifyJwt: true },
  { name: "library-ingest", verifyJwt: true },
  { name: "run-scheduled-exports", verifyJwt: false },
  { name: "seed-demo", verifyJwt: true },
  { name: "seed-superadmin", verifyJwt: true },
  { name: "seed-users", verifyJwt: true },
  { name: "syllabus-generate", verifyJwt: true },
];

const TABLE_LABELS: Record<string, string> = {
  profiles: "Корбарон", students: "Донишҷӯён", user_roles: "Нақшҳо", groups: "Гурӯҳҳо",
  faculties: "Факултаҳо", schedule_lessons: "Дарсҳо", student_contracts: "Шартномаҳо", audit_logs: "Аудит",
};

export function HealthTab() {
  const [health, setHealth] = useState<HealthStats | null>(null);
  const [buckets, setBuckets] = useState<BucketStat[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const [h, b] = await Promise.all([fetchSystemHealth(), fetchStorageStats().catch(() => [])]);
      setHealth(h);
      setBuckets(b);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Хатои номаълум");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { refresh(); }, []);

  if (loading) return <Loading />;

  return (
    <div className="p-6 w-full space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумоти воқеӣ аз get_system_health_stats() RPC</p>
        <button onClick={refresh} className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>
          <RefreshCw size={11} />Навсозӣ
        </button>
      </div>

      {error && (
        <div className="rounded-lg px-3 py-2 text-xs" style={{ background: "hsl(38 92% 50% / 0.1)", color: "hsl(38 92% 50%)" }}>
          {error} — эҳтимол миграцияи get_system_health_stats() ҳанӯз иҷро нашудааст.
        </div>
      )}

      {health && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard label="Ҳаҷми БД" value={health.db_size_pretty} />
            {Object.entries(health.table_counts).slice(0, 3).map(([t, c]) => (
              <StatCard key={t} label={TABLE_LABELS[t] ?? t} value={c.toLocaleString()} />
            ))}
          </div>
          <SectionCard title="Шумораи сабтҳо аз рӯи ҷадвал">
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
              {Object.entries(health.table_counts).map(([t, c]) => (
                <div key={t} className="rounded-lg px-3 py-2" style={{ background: "hsl(var(--muted))" }}>
                  <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>{TABLE_LABELS[t] ?? t}</p>
                  <p className="text-sm font-semibold font-mono" style={{ color: "hsl(var(--foreground))" }}>{c.toLocaleString()}</p>
                </div>
              ))}
            </div>
          </SectionCard>
        </>
      )}

      <SectionCard title="Storage buckets" subtitle="Шумораи файлҳо (то 1000 барои ҳар bucket)">
        {!buckets ? <Empty text="Дастрас нест" /> : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {buckets.map(b => (
              <div key={b.bucket} className="rounded-lg px-3 py-2" style={{ background: "hsl(var(--muted))" }}>
                <p className="text-xs font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>{b.bucket}</p>
                <p className="text-sm font-semibold" style={{ color: "hsl(var(--foreground))" }}>{b.fileCount} файл</p>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard title="Edge Functions" subtitle="Феҳристи воқеӣ (15 функсия) — сатҳи verify_jwt аз supabase/config.toml">
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-1.5">
          {EDGE_FUNCTIONS.map(f => (
            <div key={f.name} className="flex items-center gap-2 text-xs px-2.5 py-1.5 rounded-lg" style={{ background: "hsl(var(--muted))" }}>
              <span className="font-mono flex-1" style={{ color: "hsl(var(--foreground))" }}>{f.name}</span>
              <Badge color={f.verifyJwt ? "hsl(160 84% 39%)" : "hsl(38 92% 50%)"}>{f.verifyJwt ? "JWT лозим" : "JWT лозим нест"}</Badge>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
