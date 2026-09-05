import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// _optimizerAdapter.ts reads Deno.env.get(...) at call time — this repo's
// pure-logic edge-function modules have no other Deno-specific surface, so a
// minimal env shim is enough to run them under Vitest/Node.
function stubDenoEnv(vars: Record<string, string>) {
  vi.stubGlobal("Deno", { env: { get: (key: string) => vars[key] } });
}

describe("resolveOptimizerAdapter", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());

  it("defaults to the local-search engine when no engine is requested", async () => {
    stubDenoEnv({});
    const { resolveOptimizerAdapter } = await import("../../supabase/functions/ai-schedule-generate/_optimizerAdapter.ts");
    const adapter = resolveOptimizerAdapter(undefined, []);
    expect(adapter.engine).toBe("local_search");
  });

  it("throws — never silently substitutes local search — when cpsat is explicitly requested but unconfigured", async () => {
    stubDenoEnv({});
    const { resolveOptimizerAdapter } = await import("../../supabase/functions/ai-schedule-generate/_optimizerAdapter.ts");
    expect(() => resolveOptimizerAdapter("cpsat", [])).toThrow(/CPSAT_SERVICE_URL/);
  });

  it("returns a CPSATAdapter when cpsat is requested and CPSAT_SERVICE_URL is configured", async () => {
    stubDenoEnv({ CPSAT_SERVICE_URL: "https://example.invalid" });
    const { resolveOptimizerAdapter } = await import("../../supabase/functions/ai-schedule-generate/_optimizerAdapter.ts");
    const adapter = resolveOptimizerAdapter("cpsat", []);
    expect(adapter.engine).toBe("cpsat");
  });

  it("'auto' with CPSAT_SERVICE_URL set falls back to local search (with a warning) when the CP-SAT call fails", async () => {
    stubDenoEnv({ CPSAT_SERVICE_URL: "https://example.invalid" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network unreachable")));
    const { resolveOptimizerAdapter } = await import("../../supabase/functions/ai-schedule-generate/_optimizerAdapter.ts");
    const { runOptimizer } = await import("../../supabase/functions/ai-schedule-generate/_optimizer.ts");

    const warnings: string[] = [];
    const adapter = resolveOptimizerAdapter("auto", warnings);

    const ctx = {
      lessons: [], slots: [], classrooms: [], weekdays: [],
      rules: {
        max_teacher_daily: 3, max_group_daily: 4, shift1_slot_ids: [], shift2_slot_ids: [],
        day_balance_weight: 10, subject_spread_penalty: 20, teacher_overload_penalty: 15,
        morning_preference_weight: 2, gap_penalty_weight: 5, exact_room_match_bonus: 15,
      },
      availability: {}, groupSize: {}, seed: 1, timeBudgetMs: 100, maxIterations: 10,
      initialTempFactor: 0.05, coolingRate: 0.995,
    };
    const result = await adapter.run(ctx as Parameters<typeof runOptimizer>[0]);

    expect(result.engine).toBe("local_search");
    expect(warnings.length).toBeGreaterThan(0);
    expect(warnings[0]).toMatch(/CP-SAT/);
  });

  it("'local_search' request ignores CPSAT_SERVICE_URL entirely, even when configured", async () => {
    stubDenoEnv({ CPSAT_SERVICE_URL: "https://example.invalid" });
    const { resolveOptimizerAdapter } = await import("../../supabase/functions/ai-schedule-generate/_optimizerAdapter.ts");
    const adapter = resolveOptimizerAdapter("local_search", []);
    expect(adapter.engine).toBe("local_search");
  });
});

describe("LocalSearchAdapter", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());

  it("wraps runOptimizer's result unchanged, tagged with engine: local_search", async () => {
    stubDenoEnv({});
    const { LocalSearchAdapter } = await import("../../supabase/functions/ai-schedule-generate/_optimizerAdapter.ts");
    const adapter = new LocalSearchAdapter();
    const ctx = {
      lessons: [], slots: [], classrooms: [], weekdays: [],
      rules: {
        max_teacher_daily: 3, max_group_daily: 4, shift1_slot_ids: [], shift2_slot_ids: [],
        day_balance_weight: 10, subject_spread_penalty: 20, teacher_overload_penalty: 15,
        morning_preference_weight: 2, gap_penalty_weight: 5, exact_room_match_bonus: 15,
      },
      availability: {}, groupSize: {}, seed: 99, timeBudgetMs: 100, maxIterations: 10,
      initialTempFactor: 0.05, coolingRate: 0.995,
    };
    const result = await adapter.run(ctx as any);
    expect(result.engine).toBe("local_search");
    expect(result.seed).toBe(99);
  });
});
