// Smart UMS — Dormitory Priority Engine
// Deterministic, policy-driven, explainable scoring. No randomness, no LLM in the score path.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const ENGINE_VERSION = "dorm-priority-1.0.0";

type Json = Record<string, any>;

interface ComponentDef {
  enabled?: boolean;
  max_points?: number;
  source?: string;
  values?: Record<string, number>;
  // distance/travel/gpa/timing shaping
  min?: number;
  max?: number;
  direction?: "higher_is_better" | "lower_is_better";
}

function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/ӯ/g, "у")
    .replace(/ҳ/g, "х")
    .replace(/қ/g, "к")
    .replace(/ғ/g, "г")
    .replace(/ҷ/g, "ч")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function sha256(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Linear interpolation between min and max, clamped to [0,1]. */
function ramp(value: number, min: number, max: number, direction: string): number {
  if (max === min) return 0;
  const t = (value - min) / (max - min);
  const c = Math.max(0, Math.min(1, t));
  return direction === "lower_is_better" ? 1 - c : c;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const json = (body: Json, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader) return json({ error: "Ворид нашудаед" }, 401);

    // RLS-enforced client for all reads of student/application data
    const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    const admin = createClient(url, service);

    const { data: userData } = await userClient.auth.getUser();
    const uid = userData?.user?.id;
    if (!uid) return json({ error: "Сессия эътибор надорад" }, 401);

    // RBAC — only dormitory staff / rector / super admin may run the engine
    const { data: roleRows } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", uid)
      .is("revoked_at", null);
    const roles = (roleRows ?? []).map((r: any) => r.role);
    const allowed = ["dormitory_manager", "super_admin", "rector"];
    if (!roles.some((r: string) => allowed.includes(r))) {
      return json({ error: "Иҷозати иҷрои ин амал надоред" }, 403);
    }

    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    const onlyIds: string[] | null = Array.isArray(body.application_ids) ? body.application_ids : null;

    // ── 1. POLICY ────────────────────────────────────────────────────────
    const { data: policy } = await userClient
      .from("dorm_priority_policies")
      .select("*")
      .eq("is_active", true)
      .maybeSingle();

    if (!policy || !policy.is_configured) {
      return json({
        status: "POLICY_MISSING",
        policy_ready: false,
        message:
          "Қоидаи афзалият танзим ва фаъол нашудааст. То тасдиқи расмии қоида ҳеҷ холи афзалият ҳисоб карда намешавад.",
        scored: 0,
      });
    }

    const weights: Record<string, ComponentDef> = policy.weights ?? {};
    const rules: Json = policy.rules ?? {};
    const campusLat = policy.campus_lat != null ? Number(policy.campus_lat) : null;
    const campusLng = policy.campus_lng != null ? Number(policy.campus_lng) : null;
    const travelSpeed = rules?.travel_speed_kmh != null ? Number(rules.travel_speed_kmh) : null;

    // ── 2. DATA ──────────────────────────────────────────────────────────
    let q = userClient
      .from("dorm_applications")
      .select(
        `id, status, created_at, desired_start_date, reason, documents, student_id,
         student:students!dorm_applications_student_id_fkey(
           id, user_id, gender, course, gpa, social_category, address, status, faculty_id,
           profile:profiles!students_profile_fkey(first_name,last_name)
         )`,
      )
      .is("deleted_at", null);
    // Default cohort = open applications; an explicit list may target any application
    if (!onlyIds) q = q.in("status", ["submitted", "under_review", "waitlisted"]);
    if (onlyIds) q = q.in("id", onlyIds);
    const { data: apps, error: appErr } = await q;
    if (appErr) return json({ error: appErr.message }, 400);
    const applications = apps ?? [];

    if (applications.length === 0) {
      return json({ status: "OK", policy_ready: true, scored: 0, message: "Дархости баррасишаванда нест" });
    }

    // active allocations (eligibility)
    const { data: activeAllocs } = await userClient
      .from("dorm_allocations")
      .select("student_id")
      .eq("is_active", true);
    const allocatedStudents = new Set((activeAllocs ?? []).map((a: any) => a.student_id));

    // ── 3. GEOSPATIAL ────────────────────────────────────────────────────
    const { data: geoPoints } = await userClient.from("dorm_geo_points").select("*");
    const gazetteer = (geoPoints ?? []).map((p: any) => ({
      ...p,
      tokens: [normalize(p.name_tj), p.name_ru ? normalize(p.name_ru) : ""].filter(Boolean),
    }));

    const geoCache = new Map<string, Json>();
    const geoRows: Json[] = [];
    const geoStats = { ok: 0, unknown: 0 };

    async function resolveGeo(rawAddress: string | null): Promise<Json> {
      if (!rawAddress || !rawAddress.trim()) {
        return { status: "UNKNOWN", notes: "Суроға дар система нест" };
      }
      const key = await sha256(normalize(rawAddress));
      if (geoCache.has(key)) return geoCache.get(key)!;

      const norm = normalize(rawAddress);
      const match = gazetteer.find((p: any) => p.tokens.some((t: string) => t && norm.includes(t)));

      let res: Json;
      if (!match) {
        res = {
          status: "UNKNOWN",
          provider: "internal_gazetteer",
          notes: "Суроға бо маълумотномаи ҷуғрофӣ мувофиқат накард",
        };
      } else if (campusLat == null || campusLng == null) {
        res = {
          status: "UNKNOWN",
          provider: "internal_gazetteer",
          matched_point_key: match.key,
          lat: Number(match.lat),
          lng: Number(match.lng),
          notes: "Координатаи кампус дар қоида муайян нашудааст",
        };
      } else {
        const distance = haversineKm(Number(match.lat), Number(match.lng), campusLat, campusLng);
        const travel = travelSpeed && travelSpeed > 0 ? (distance / travelSpeed) * 60 : null;
        res = {
          status: "OK",
          provider: "internal_gazetteer",
          matched_point_key: match.key,
          lat: Number(match.lat),
          lng: Number(match.lng),
          distance_km: Math.round(distance * 100) / 100,
          travel_minutes: travel != null ? Math.round(travel) : null,
          travel_method: travel != null ? `great_circle / ${travelSpeed} km-h (ESTIMATED)` : null,
          accessibility:
            travel == null ? "UNKNOWN" : travel >= 180 ? "hard" : travel >= 60 ? "moderate" : "easy",
        };
      }
      geoCache.set(key, res);
      geoRows.push({
        address_hash: key,
        raw_address: rawAddress,
        matched_point_key: res.matched_point_key ?? null,
        lat: res.lat ?? null,
        lng: res.lng ?? null,
        distance_km: res.distance_km ?? null,
        travel_minutes: res.travel_minutes ?? null,
        travel_method: res.travel_method ?? null,
        accessibility: res.accessibility ?? null,
        status: res.status,
        provider: res.provider ?? "internal_gazetteer",
        notes: res.notes ?? null,
        updated_at: new Date().toISOString(),
      });
      return res;
    }

    // ── 4. SCORING ───────────────────────────────────────────────────────
    const now = Date.now();
    const results: Json[] = [];

    for (const app of applications) {
      const s: any = app.student ?? {};
      const geo = await resolveGeo(s.address ?? null);
      if (geo.status === "OK") geoStats.ok++; else geoStats.unknown++;
      const components: Json[] = [];
      const unknown: string[] = [];

      const push = (
        keyName: string,
        label: string,
        def: ComponentDef,
        rawValue: any,
        ratio: number | null,
        detail: string,
      ) => {
        const maxPts = Number(def.max_points ?? 0);
        const points = ratio == null ? 0 : Math.round(ratio * maxPts * 100) / 100;
        components.push({
          key: keyName,
          label,
          raw_value: rawValue ?? null,
          status: ratio == null ? "UNKNOWN" : "OK",
          points,
          max_points: maxPts,
          source: def.source ?? "MISSING",
          detail,
        });
        if (ratio == null) unknown.push(keyName);
      };

      // distance
      const dDist = weights.distance_km ?? {};
      if (dDist.enabled) {
        const v = geo.status === "OK" ? Number(geo.distance_km) : null;
        push(
          "distance_km",
          "Масофа то кампус",
          dDist,
          v,
          v == null ? null : ramp(v, Number(dDist.min ?? 0), Number(dDist.max ?? 300), dDist.direction ?? "higher_is_better"),
          v == null ? (geo.notes ?? "Маълумоти ҷуғрофӣ нокифоя") : `${v} км аз кампус`,
        );
      }
      // travel time
      const dTravel = weights.travel_minutes ?? {};
      if (dTravel.enabled) {
        const v = geo.status === "OK" && geo.travel_minutes != null ? Number(geo.travel_minutes) : null;
        push(
          "travel_minutes",
          "Вақти тахминии роҳ",
          dTravel,
          v,
          v == null ? null : ramp(v, Number(dTravel.min ?? 0), Number(dTravel.max ?? 480), dTravel.direction ?? "higher_is_better"),
          v == null ? "Вақти роҳ ҳисоб нашуд" : `${v} дақиқа (тахминӣ)`,
        );
      }
      // social category (policy-defined values only)
      const dSoc = weights.social_category ?? {};
      if (dSoc.enabled) {
        const cat = s.social_category ?? null;
        const table = dSoc.values ?? {};
        const raw = cat != null && cat in table ? Number(table[cat]) : null;
        const maxPts = Number(dSoc.max_points ?? 0);
        push(
          "social_category",
          "Категорияи иҷтимоӣ",
          dSoc,
          cat,
          raw == null ? (cat == null ? null : 0) : maxPts === 0 ? 0 : raw / maxPts,
          cat == null ? "Категория дар система нест" : `Категория: ${cat}`,
        );
      }
      // academic gpa
      const dGpa = weights.academic_gpa ?? {};
      if (dGpa.enabled) {
        const v = s.gpa != null ? Number(s.gpa) : null;
        push(
          "academic_gpa",
          "Нишондиҳандаи таҳсил (GPA)",
          dGpa,
          v,
          v == null ? null : ramp(v, Number(dGpa.min ?? 0), Number(dGpa.max ?? 5), dGpa.direction ?? "higher_is_better"),
          v == null ? "GPA дар система нест" : `GPA: ${v}`,
        );
      }
      // course year
      const dCourse = weights.course_year ?? {};
      if (dCourse.enabled) {
        const c = s.course != null ? String(s.course) : null;
        const table = dCourse.values ?? {};
        const maxPts = Number(dCourse.max_points ?? 0);
        const raw = c != null && c in table ? Number(table[c]) : null;
        push(
          "course_year",
          "Курс",
          dCourse,
          s.course ?? null,
          raw == null ? (c == null ? null : 0) : maxPts === 0 ? 0 : raw / maxPts,
          c == null ? "Курс маълум нест" : `Курси ${c}`,
        );
      }
      // application timing (earlier submission = higher, bounded by policy window days)
      const dTime = weights.application_timing ?? {};
      if (dTime.enabled) {
        const days = app.created_at ? (now - new Date(app.created_at).getTime()) / 86400000 : null;
        const v = days == null ? null : Math.round(days * 10) / 10;
        push(
          "application_timing",
          "Вақти пешниҳоди дархост",
          dTime,
          v,
          v == null ? null : ramp(v, Number(dTime.min ?? 0), Number(dTime.max ?? 60), dTime.direction ?? "higher_is_better"),
          v == null ? "Санаи дархост нест" : `${v} рӯз пеш пешниҳод шудааст`,
        );
      }

      const total = Math.round(components.reduce((a, c) => a + Number(c.points), 0) * 100) / 100;
      const maxScore = Math.round(components.reduce((a, c) => a + Number(c.max_points), 0) * 100) / 100;
      const known = components.filter((c) => c.status === "OK").length;
      const completeness = components.length ? Math.round((known / components.length) * 100) / 100 : 0;

      // eligibility (policy rules only — AI never changes this)
      const elig = rules.eligibility ?? {};
      const failures: string[] = [];
      if (elig.require_active_student && s.status !== "active") failures.push("Донишҷӯ ҳолати фаъол надорад");
      if (elig.require_no_active_allocation && allocatedStudents.has(s.id))
        failures.push("Донишҷӯ аллакай ҷойи фаъоли хобгоҳ дорад");
      if (elig.require_gender_known && !s.gender) failures.push("Ҷинс маълум нест (барои ҷудокунии биноҳо лозим)");
      const eligible = failures.length === 0;

      // recommendation (advisory only)
      const th = rules.recommend_thresholds ?? {};
      let recommendation = "insufficient_data";
      if (!eligible) recommendation = "not_eligible";
      else if (completeness < Number(rules.min_data_completeness ?? 0.5)) recommendation = "insufficient_data";
      else if (th.allocate != null && total >= Number(th.allocate)) recommendation = "recommend_allocate";
      else if (th.waitlist != null && total >= Number(th.waitlist)) recommendation = "recommend_waitlist";
      else if (th.allocate != null || th.waitlist != null) recommendation = "recommend_review";

      const name = `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""}`.trim();
      const explanation = [
        `${name || "Донишҷӯ"} — холи умумӣ ${total} аз ${maxScore} (қоидаи v${policy.version}).`,
        ...components.map(
          (c) =>
            `• ${c.label}: ${c.status === "OK" ? `${c.points}/${c.max_points} хол` : `НОМАЪЛУМ (0/${c.max_points})`} — ${c.detail} [манбаъ: ${c.source}]`,
        ),
        eligible
          ? "Шартҳои мувофиқат иҷро шудаанд."
          : `Мувофиқат нест: ${failures.join("; ")}`,
        `Пуррагии маълумот: ${Math.round(completeness * 100)}%. Тавсия маслиҳатист — қарори ниҳоиро танҳо мудири хобгоҳ қабул мекунад.`,
      ].join("\n");

      results.push({
        application_id: app.id,
        policy_id: policy.id,
        policy_version: policy.version,
        engine_version: ENGINE_VERSION,
        total_score: total,
        max_score: maxScore,
        components,
        eligibility: { eligible, failures },
        data_completeness: completeness,
        unknown_fields: unknown,
        explanation,
        recommendation,
        fairness: {},
        computed_at: new Date().toISOString(),
        _gender: s.gender ?? null,
        _faculty: s.faculty_id ?? null,
      });
    }

    // ── 5. FAIRNESS ──────────────────────────────────────────────────────
    const scored = results.filter((r) => r.eligibility.eligible);
    const mean = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
    const byGender: Record<string, number[]> = {};
    for (const r of scored) {
      const g = r._gender ?? "unknown";
      (byGender[g] ??= []).push(r.total_score);
    }
    const genderMeans = Object.fromEntries(
      Object.entries(byGender).map(([g, v]) => [g, Math.round(mean(v) * 100) / 100]),
    );
    const genderVals = Object.values(genderMeans) as number[];
    const overallMax = Math.max(1, ...results.map((r) => Number(r.max_score)));
    const gap = genderVals.length > 1 ? Math.max(...genderVals) - Math.min(...genderVals) : 0;
    const gapRatio = Math.round((gap / overallMax) * 1000) / 1000;
    const genderUsedInScoring = Object.keys(weights).includes("gender");
    const unknownHeavy = results.filter((r) => Number(r.data_completeness) < 0.5).length;

    const fairness = {
      checked_at: new Date().toISOString(),
      cohort_size: results.length,
      eligible_count: scored.length,
      gender_mean_scores: genderMeans,
      gender_gap_ratio: gapRatio,
      gender_gap_flag: gapRatio > Number(rules.fairness_gap_threshold ?? 0.15),
      gender_used_as_scoring_factor: genderUsedInScoring,
      low_data_applications: unknownHeavy,
      deterministic: true,
      notes: genderUsedInScoring
        ? "ОГОҲӢ: ҷинс ҳамчун омили холгузорӣ истифода шудааст — ин танҳо барои ҷудокунии бино иҷозат аст."
        : "Ҷинс танҳо барои ҷудокунии бино истифода мешавад, дар холгузорӣ не.",
    };

    // ── 6. PERSIST ───────────────────────────────────────────────────────
    if (geoRows.length) {
      await admin.from("dorm_geo_resolutions").upsert(geoRows, { onConflict: "address_hash" });
    }
    const rows = results.map(({ _gender, _faculty, ...r }) => ({ ...r, fairness }));
    const { error: upErr } = await admin
      .from("dorm_application_scores")
      .upsert(rows, { onConflict: "application_id" });
    if (upErr) return json({ error: upErr.message }, 400);

    await admin.from("audit_logs").insert({
      actor_id: uid,
      action: "dorm_priority_scored",
      entity_type: "dorm_application_scores",
      entity_id: policy.id,
      new_values: {
        engine_version: ENGINE_VERSION,
        policy_version: policy.version,
        scored: rows.length,
        fairness,
      },
    });

    return json({
      status: "OK",
      policy_ready: true,
      policy_version: policy.version,
      engine_version: ENGINE_VERSION,
      scored: rows.length,
      geospatial: {
        resolved: geoStats.ok,
        unknown: geoStats.unknown,
        provider: "internal_gazetteer",

      },
      fairness,
    });
  } catch (e) {
    console.error("dorm-priority-score error:", e);
    return json({ error: (e as Error).message }, 500);
  }
});
