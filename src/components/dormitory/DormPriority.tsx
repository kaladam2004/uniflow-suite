import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { AlertTriangle, Gauge, Scale, Settings2, Sparkles, Loader2, ShieldCheck } from "lucide-react";

/* ═══════════════ Types ═══════════════ */

export interface ScoreComponent {
  key: string;
  label: string;
  raw_value: unknown;
  status: "OK" | "UNKNOWN";
  points: number;
  max_points: number;
  source: string;
  detail: string;
}

export interface AppScore {
  application_id: string;
  policy_version: number | null;
  engine_version: string;
  total_score: number | null;
  max_score: number | null;
  components: ScoreComponent[];
  eligibility: { eligible?: boolean; failures?: string[] };
  data_completeness: number | null;
  unknown_fields: string[];
  explanation: string | null;
  recommendation: string;
  fairness: Record<string, any>;
  computed_at: string;
}

export const RECOMMENDATION_LABEL: Record<string, { label: string; color: string; bg: string }> = {
  recommend_allocate: { label: "Тавсия: таъин", color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
  recommend_waitlist: { label: "Тавсия: навбат", color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
  recommend_review: { label: "Баррасии дастӣ", color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
  not_eligible: { label: "Мувофиқат нест", color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.1)" },
  insufficient_data: { label: "Маълумот нокифоя", color: "hsl(var(--muted-foreground))", bg: "hsl(var(--muted))" },
};

const SOCIAL_LABELS: Record<string, string> = {
  none: "Оддӣ",
  half_orphan: "Нимятим",
  orphan: "Ятим",
  disabled: "Маъюб",
};

const COMPONENT_META: { key: string; label: string; hasValues?: "social" | "course"; ranged?: boolean; hint: string }[] = [
  { key: "distance_km", label: "Масофа то кампус (км)", ranged: true, hint: "Аз маълумотномаи ҷуғрофӣ ҳисоб мешавад" },
  { key: "travel_minutes", label: "Вақти тахминии роҳ (дақ.)", ranged: true, hint: "Талаб: суръати ҳисобӣ" },
  { key: "social_category", label: "Категорияи иҷтимоӣ", hasValues: "social", hint: "Танҳо бо асоси ҳуҷҷати расмӣ" },
  { key: "academic_gpa", label: "GPA", ranged: true, hint: "Нишондиҳандаи таҳсил" },
  { key: "course_year", label: "Курс", hasValues: "course", hint: "Хол барои ҳар курс" },
  { key: "application_timing", label: "Вақти пешниҳод (рӯз)", ranged: true, hint: "Дархости барвақттар — холи бештар" },
];

/* ═══════════════ Hooks ═══════════════ */

export function useDormPolicy() {
  return useQuery({
    queryKey: ["dorm-priority-policy"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_priority_policies" as any)
        .select("*")
        .order("version", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data as any;
    },
  });
}

export function useDormScores() {
  return useQuery({
    queryKey: ["dorm-application-scores"],
    queryFn: async () => {
      const { data, error } = await supabase.from("dorm_application_scores" as any).select("*");
      if (error) throw error;
      const map: Record<string, AppScore> = {};
      for (const r of (data ?? []) as any[]) map[r.application_id] = r as AppScore;
      return map;
    },
  });
}

/* ═══════════════ Policy dialog ═══════════════ */

function emptyDef() {
  return { enabled: false, max_points: 0, source: "MISSING", min: 0, max: 100, direction: "higher_is_better", values: {} as Record<string, number> };
}

export function PriorityPolicyDialog({ open, onOpenChange, policy }: { open: boolean; onOpenChange: (v: boolean) => void; policy: any }) {
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [weights, setWeights] = useState<Record<string, any>>(() => {
    const base: Record<string, any> = {};
    for (const c of COMPONENT_META) base[c.key] = { ...emptyDef(), ...(policy?.weights?.[c.key] ?? {}) };
    return base;
  });
  const [rules, setRules] = useState<any>(() => policy?.rules ?? {});
  const [campus, setCampus] = useState({ lat: policy?.campus_lat ?? "", lng: policy?.campus_lng ?? "" });
  const [legal, setLegal] = useState(
    policy?.legal_basis && !String(policy.legal_basis).startsWith("MISSING") ? policy.legal_basis : "",
  );

  const setW = (key: string, patch: any) => setWeights((w) => ({ ...w, [key]: { ...w[key], ...patch } }));

  const save = async (activate: boolean) => {
    if (activate && !legal.trim()) {
      toast.error("Асоси ҳуқуқӣ/санади донишгоҳро нависед — бе он қоида фаъол намешавад");
      return;
    }
    setSaving(true);
    try {
      const cleanWeights: Record<string, any> = {};
      for (const c of COMPONENT_META) {
        const w = weights[c.key];
        cleanWeights[c.key] = {
          enabled: !!w.enabled,
          max_points: Number(w.max_points) || 0,
          source: w.enabled ? (w.source && w.source !== "MISSING" ? w.source : legal || "university_policy") : "MISSING",
          min: Number(w.min) || 0,
          max: Number(w.max) || 0,
          direction: w.direction ?? "higher_is_better",
          values: w.values ?? {},
        };
      }
      const cleanRules = {
        eligibility: {
          require_active_student: rules?.eligibility?.require_active_student ?? true,
          require_no_active_allocation: rules?.eligibility?.require_no_active_allocation ?? true,
          require_gender_known: rules?.eligibility?.require_gender_known ?? true,
        },
        travel_speed_kmh: rules?.travel_speed_kmh ? Number(rules.travel_speed_kmh) : null,
        min_data_completeness: rules?.min_data_completeness != null ? Number(rules.min_data_completeness) : 0.5,
        fairness_gap_threshold: rules?.fairness_gap_threshold != null ? Number(rules.fairness_gap_threshold) : 0.15,
        recommend_thresholds: {
          allocate: rules?.recommend_thresholds?.allocate != null && rules.recommend_thresholds.allocate !== "" ? Number(rules.recommend_thresholds.allocate) : null,
          waitlist: rules?.recommend_thresholds?.waitlist != null && rules.recommend_thresholds.waitlist !== "" ? Number(rules.recommend_thresholds.waitlist) : null,
        },
      };

      const { error } = await supabase.rpc("dorm_save_priority_policy" as any, {
        p_policy_id: policy.id,
        p_weights: cleanWeights,
        p_rules: cleanRules,
        p_campus_lat: campus.lat === "" ? null : Number(campus.lat),
        p_campus_lng: campus.lng === "" ? null : Number(campus.lng),
        p_legal_basis: legal || null,
      } as any);
      if (error) throw error;

      if (activate) {
        const { error: aErr } = await supabase.rpc("dorm_activate_priority_policy" as any, { p_policy_id: policy.id } as any);
        if (aErr) throw aErr;
      }
      qc.invalidateQueries({ queryKey: ["dorm-priority-policy"] });
      toast.success(activate ? "Қоида захира ва фаъол шуд" : "Қоида захира шуд");
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl max-w-2xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-[15px] font-bold flex items-center gap-2">
            <Settings2 className="h-4 w-4" /> Қоидаи афзалияти хобгоҳ (v{policy?.version})
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div className="p-3 rounded-xl text-[12px]" style={{ background: "hsl(38 92% 50% / 0.08)", border: "1px solid hsl(38 92% 50% / 0.25)" }}>
            Танҳо омилҳое фаъол кунед, ки дар санади расмии донишгоҳ пешбинӣ шудаанд. Омили ғайрифаъол ҳеҷ хол намедиҳад.
            Ҷинс ҳамчун омили холгузорӣ иҷозат нест — он танҳо барои ҷудокунии бино истифода мешавад.
          </div>

          <div className="space-y-1.5">
            <Label className="text-[12px] font-semibold">Асоси ҳуқуқӣ / санади донишгоҳ *</Label>
            <Textarea rows={2} value={legal} onChange={(e) => setLegal(e.target.value)} className="rounded-xl text-[13px]"
              placeholder="Мисол: Низомномаи хобгоҳи донишгоҳ, банди 4.2 (фармони №...)" />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-[12px] font-semibold">Кампус — Lat</Label>
              <Input value={campus.lat} onChange={(e) => setCampus({ ...campus, lat: e.target.value })} className="rounded-xl h-9" placeholder="38.5598" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[12px] font-semibold">Кампус — Lng</Label>
              <Input value={campus.lng} onChange={(e) => setCampus({ ...campus, lng: e.target.value })} className="rounded-xl h-9" placeholder="68.7870" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[12px] font-semibold">Суръати ҳисобӣ (км/соат)</Label>
              <Input value={rules?.travel_speed_kmh ?? ""} onChange={(e) => setRules({ ...rules, travel_speed_kmh: e.target.value })} className="rounded-xl h-9" placeholder="45" />
            </div>
          </div>

          <div className="space-y-3">
            {COMPONENT_META.map((c) => {
              const w = weights[c.key];
              return (
                <div key={c.key} className="p-3 rounded-xl space-y-2" style={{ border: "1px solid hsl(var(--border))" }}>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[13px] font-semibold">{c.label}</p>
                      <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{c.hint}</p>
                    </div>
                    <Switch checked={!!w.enabled} onCheckedChange={(v) => setW(c.key, { enabled: v })} />
                  </div>
                  {w.enabled && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div>
                        <Label className="text-[11px]">Холи ниҳоӣ</Label>
                        <Input className="h-8 rounded-lg" value={w.max_points} onChange={(e) => setW(c.key, { max_points: e.target.value })} />
                      </div>
                      {c.ranged && (
                        <>
                          <div>
                            <Label className="text-[11px]">Ҳадди ақал</Label>
                            <Input className="h-8 rounded-lg" value={w.min} onChange={(e) => setW(c.key, { min: e.target.value })} />
                          </div>
                          <div>
                            <Label className="text-[11px]">Ҳадди аксар</Label>
                            <Input className="h-8 rounded-lg" value={w.max} onChange={(e) => setW(c.key, { max: e.target.value })} />
                          </div>
                          <div>
                            <Label className="text-[11px]">Самт</Label>
                            <select
                              className="h-8 w-full rounded-lg text-[12px] px-2"
                              style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--background))" }}
                              value={w.direction}
                              onChange={(e) => setW(c.key, { direction: e.target.value })}
                            >
                              <option value="higher_is_better">Зиёд = холи бештар</option>
                              <option value="lower_is_better">Кам = холи бештар</option>
                            </select>
                          </div>
                        </>
                      )}
                      {c.hasValues === "social" &&
                        Object.keys(SOCIAL_LABELS).map((k) => (
                          <div key={k}>
                            <Label className="text-[11px]">{SOCIAL_LABELS[k]}</Label>
                            <Input className="h-8 rounded-lg" value={w.values?.[k] ?? ""} onChange={(e) => setW(c.key, { values: { ...w.values, [k]: Number(e.target.value) || 0 } })} />
                          </div>
                        ))}
                      {c.hasValues === "course" &&
                        [1, 2, 3, 4, 5].map((k) => (
                          <div key={k}>
                            <Label className="text-[11px]">Курси {k}</Label>
                            <Input className="h-8 rounded-lg" value={w.values?.[k] ?? ""} onChange={(e) => setW(c.key, { values: { ...w.values, [k]: Number(e.target.value) || 0 } })} />
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <Label className="text-[11px]">Ҳадди тавсияи таъин</Label>
              <Input className="h-8 rounded-lg" value={rules?.recommend_thresholds?.allocate ?? ""}
                onChange={(e) => setRules({ ...rules, recommend_thresholds: { ...rules?.recommend_thresholds, allocate: e.target.value } })} />
            </div>
            <div>
              <Label className="text-[11px]">Ҳадди тавсияи навбат</Label>
              <Input className="h-8 rounded-lg" value={rules?.recommend_thresholds?.waitlist ?? ""}
                onChange={(e) => setRules({ ...rules, recommend_thresholds: { ...rules?.recommend_thresholds, waitlist: e.target.value } })} />
            </div>
            <div>
              <Label className="text-[11px]">Ҳадди пуррагии маълумот</Label>
              <Input className="h-8 rounded-lg" value={rules?.min_data_completeness ?? 0.5}
                onChange={(e) => setRules({ ...rules, min_data_completeness: e.target.value })} />
            </div>
            <div>
              <Label className="text-[11px]">Ҳадди фарқи одилона</Label>
              <Input className="h-8 rounded-lg" value={rules?.fairness_gap_threshold ?? 0.15}
                onChange={(e) => setRules({ ...rules, fairness_gap_threshold: e.target.value })} />
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" className="rounded-xl" onClick={() => onOpenChange(false)}>Бекор</Button>
          <Button variant="outline" className="rounded-xl" disabled={saving} onClick={() => save(false)}>Танҳо захира</Button>
          <Button className="rounded-xl" disabled={saving} onClick={() => save(true)}>
            {saving ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <ShieldCheck className="h-4 w-4 mr-1.5" />}
            Захира ва фаъол кардан
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ═══════════════ Toolbar ═══════════════ */

export function PriorityToolbar({ canManage }: { canManage: boolean }) {
  const qc = useQueryClient();
  const { data: policy } = useDormPolicy();
  const { data: scores = {} } = useDormScores();
  const [cfgOpen, setCfgOpen] = useState(false);
  const [running, setRunning] = useState(false);

  const fairness = useMemo(() => {
    const first = Object.values(scores as Record<string, AppScore>)[0];
    return first?.fairness ?? null;
  }, [scores]);

  const recompute = async () => {
    setRunning(true);
    try {
      const { data, error } = await supabase.functions.invoke("dorm-priority-score", { body: {} });
      if (error) {
        const details = (error as any)?.context ? await (error as any).context.text() : error.message;
        throw new Error(details);
      }
      if (data?.status === "POLICY_MISSING") {
        toast.warning(data.message);
      } else {
        toast.success(
          `${data.scored} дархост баҳо дода шуд · ҷуғрофия: ${data.geospatial?.resolved ?? 0} маълум / ${data.geospatial?.unknown ?? 0} номаълум`,
        );
      }
      qc.invalidateQueries({ queryKey: ["dorm-application-scores"] });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setRunning(false);
    }
  };

  if (!canManage) return null;
  const ready = policy?.is_active && policy?.is_configured;

  return (
    <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: ready ? "hsl(160 70% 36% / 0.12)" : "hsl(38 92% 50% / 0.12)" }}>
            {ready ? <Gauge className="h-4 w-4" style={{ color: "hsl(160 68% 30%)" }} /> : <AlertTriangle className="h-4 w-4" style={{ color: "hsl(38 84% 38%)" }} />}
          </div>
          <div>
            <p className="text-[13px] font-semibold">Системаи афзалияти дархостҳо</p>
            <p className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
              {ready
                ? `Қоидаи v${policy.version} фаъол · ${Object.keys(scores).length} дархост баҳогузорӣ шуда`
                : "Қоида танзим ё фаъол нашудааст — то он вақт ҳеҷ холи афзалият ҳисоб намешавад"}
            </p>
            {ready && fairness && (
              <p className="text-[11px] mt-1 flex items-center gap-1" style={{ color: fairness.gender_gap_flag ? "hsl(38 84% 38%)" : "hsl(160 68% 30%)" }}>
                <Scale className="h-3 w-3" />
                Санҷиши одилона: фарқи миёна аз рӯи ҷинс {Math.round((fairness.gender_gap_ratio ?? 0) * 100)}%
                {fairness.gender_gap_flag ? " — диққат лозим" : " — дар ҳудуди меъёр"}
                {fairness.low_data_applications ? ` · ${fairness.low_data_applications} дархост бо маълумоти нокифоя` : ""}
              </p>
            )}
          </div>
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setCfgOpen(true)}>
            <Settings2 className="h-3.5 w-3.5 mr-1.5" />Қоида
          </Button>
          <Button size="sm" className="rounded-xl" disabled={!ready || running} onClick={recompute}>
            {running ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 mr-1.5" />}
            Ҳисоби афзалият
          </Button>
        </div>
      </div>
      {policy && <PriorityPolicyDialog open={cfgOpen} onOpenChange={setCfgOpen} policy={policy} />}
    </div>
  );
}

/* ═══════════════ Score cell + detail ═══════════════ */

export function ScoreCell({ score, onOpen }: { score?: AppScore; onOpen: () => void }) {
  if (!score) return <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>—</span>;
  const rec = RECOMMENDATION_LABEL[score.recommendation] ?? RECOMMENDATION_LABEL.insufficient_data;
  return (
    <button type="button" onClick={onOpen} className="text-left">
      <p className="text-[13px] font-bold tabular-nums">{score.total_score ?? 0}<span className="text-[11px] font-normal" style={{ color: "hsl(var(--muted-foreground))" }}> / {score.max_score ?? 0}</span></p>
      <span className="inline-block text-[10.5px] font-semibold px-1.5 py-0.5 rounded-full mt-0.5" style={{ background: rec.bg, color: rec.color }}>{rec.label}</span>
      {score.unknown_fields?.length > 0 && (
        <p className="text-[10px] mt-0.5" style={{ color: "hsl(38 84% 38%)" }}>{score.unknown_fields.length} омили номаълум</p>
      )}
    </button>
  );
}

export function ScoreDetailDialog({ score, studentName, onClose }: { score: AppScore | null; studentName: string; onClose: () => void }) {
  const rec = score ? RECOMMENDATION_LABEL[score.recommendation] ?? RECOMMENDATION_LABEL.insufficient_data : null;
  return (
    <Dialog open={!!score} onOpenChange={() => onClose()}>
      <DialogContent className="rounded-2xl max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-[15px] font-bold">Таҳлили афзалият — {studentName}</DialogTitle>
        </DialogHeader>
        {score && (
          <div className="space-y-3 py-1">
            <div className="flex items-center justify-between p-3 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)" }}>
              <div>
                <p className="text-[22px] font-bold tabular-nums leading-none">{score.total_score} <span className="text-[13px] font-normal">/ {score.max_score}</span></p>
                <p className="text-[11px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Қоида v{score.policy_version} · {score.engine_version} · пуррагии маълумот {Math.round((score.data_completeness ?? 0) * 100)}%
                </p>
              </div>
              {rec && <span className="text-[11px] font-semibold px-2 py-1 rounded-full" style={{ background: rec.bg, color: rec.color }}>{rec.label}</span>}
            </div>

            <div className="space-y-1.5">
              {score.components.map((c) => (
                <div key={c.key} className="flex items-center justify-between gap-3 p-2.5 rounded-xl" style={{ border: "1px solid hsl(var(--border))" }}>
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-semibold">{c.label}</p>
                    <p className="text-[11px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{c.detail}</p>
                    <p className="text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>манбаъ: {c.source}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-[13px] font-bold tabular-nums" style={{ color: c.status === "UNKNOWN" ? "hsl(38 84% 38%)" : "hsl(var(--foreground))" }}>
                      {c.status === "UNKNOWN" ? "НОМАЪЛУМ" : c.points}
                    </p>
                    <p className="text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>аз {c.max_points}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-3 rounded-xl text-[12px]"
              style={score.eligibility?.eligible
                ? { background: "hsl(160 70% 36% / 0.08)", border: "1px solid hsl(160 70% 36% / 0.2)" }
                : { background: "hsl(0 78% 52% / 0.08)", border: "1px solid hsl(0 78% 52% / 0.2)" }}>
              {score.eligibility?.eligible
                ? "Шартҳои мувофиқат иҷро шудаанд."
                : `Мувофиқат нест: ${(score.eligibility?.failures ?? []).join("; ")}`}
            </div>

            <div className="p-3 rounded-xl text-[12px] whitespace-pre-line" style={{ background: "hsl(var(--muted)/0.4)" }}>
              {score.explanation}
            </div>

            <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
              Ин танҳо тавсияи ҳисобист. Қарори ниҳоӣ ва мувофиқатро танҳо мудири хобгоҳ қабул мекунад.
            </p>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" className="rounded-xl" onClick={onClose}>Пӯшидан</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
