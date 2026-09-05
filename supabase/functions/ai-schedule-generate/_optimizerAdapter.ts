// Optimizer adapter layer — lets the rest of the codebase call "the
// optimizer" without caring whether the actual solve happens in-process
// (local search / simulated annealing, _optimizer.ts) or in a separate
// CP-SAT service (Google OR-Tools, real constraint programming).
//
// Why this exists: OR-Tools has no maintained WASM/JS build and Supabase
// Edge Functions (Deno, no FFI) cannot run the native Python/C++ solver
// in-process. Rather than either (a) faking "CP-SAT" with the local-search
// engine, or (b) blocking this feature on provisioning external
// infrastructure this session cannot create, the codebase is architected
// so a real CP-SAT solve can be plugged in later as an HTTP service with
// zero changes to callers: implement OptimizerAdapter, point
// CPSAT_SERVICE_URL at it, done. See services/cpsat-optimizer/ at the repo
// root for a real, working reference implementation of that service
// (FastAPI + ortools.sat.python.cp_model) — not deployed by default, but
// runnable and honest about solver status (never claims OPTIMAL unless the
// solver itself reports OPTIMAL).
import type { OptimizerContext, OptimizerResult } from "./_optimizer.ts";
import { runOptimizer } from "./_optimizer.ts";

export type OptimizerEngine = "local_search" | "cpsat";

/** Extends OptimizerResult with which engine actually produced it, and (for
 *  cpsat) the solver's own reported status — never fabricated. */
export interface AdapterResult extends OptimizerResult {
  engine: OptimizerEngine;
  /** Only meaningful for engine: "cpsat". Absent for local_search, which has
   *  no concept of provable optimality — it is an anytime heuristic. */
  solver_status?: "OPTIMAL" | "FEASIBLE" | "INFEASIBLE" | "UNKNOWN" | "ERROR";
}

export interface OptimizerAdapter {
  readonly engine: OptimizerEngine;
  run(ctx: OptimizerContext): Promise<AdapterResult>;
}

// ── Local search (production default, always available) ────────────────
export class LocalSearchAdapter implements OptimizerAdapter {
  readonly engine: OptimizerEngine = "local_search";
  run(ctx: OptimizerContext): Promise<AdapterResult> {
    return Promise.resolve({ ...runOptimizer(ctx), engine: "local_search" });
  }
}

// ── CP-SAT (external service, optional) ──────────────────────────────────
// Deliberately fails loud, not silent, when misconfigured or unreachable —
// an operator who explicitly asked for CP-SAT must know it didn't run,
// never get a local-search result mislabeled as CP-SAT.
export class CPSATAdapter implements OptimizerAdapter {
  readonly engine: OptimizerEngine = "cpsat";
  constructor(private readonly serviceUrl: string) {}

  async run(ctx: OptimizerContext): Promise<AdapterResult> {
    // CP-SAT needs its own budget, independent of the local-search time
    // budget — constraint solving over a whole faculty can legitimately
    // need tens of seconds even when it will only reach FEASIBLE, not
    // OPTIMAL, inside that window. Give it generous headroom capped well
    // under Supabase's edge function wall-clock limit.
    const budgetMs = Math.min(Math.max(ctx.timeBudgetMs, 20_000), 55_000);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), budgetMs + 5_000);
    try {
      const resp = await fetch(`${this.serviceUrl.replace(/\/+$/, "")}/optimize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          lessons: ctx.lessons,
          slots: ctx.slots,
          classrooms: ctx.classrooms,
          weekdays: ctx.weekdays,
          rules: ctx.rules,
          availability: ctx.availability,
          group_size: ctx.groupSize,
          time_budget_ms: budgetMs,
          seed: ctx.seed,
        }),
      });
      if (!resp.ok) {
        const text = await resp.text().catch(() => "");
        throw new Error(`CP-SAT хизмат хатои ${resp.status} баргардонд: ${text.slice(0, 300)}`);
      }
      const data = await resp.json();
      if (!data || !Array.isArray(data.lessons)) {
        throw new Error("CP-SAT хизмат ҷавоби нодуруст баргардонд (lessons мавҷуд нест)");
      }
      return {
        lessons: data.lessons,
        initial_cost: data.initial_cost ?? 0,
        final_cost: data.final_cost ?? 0,
        iterations_run: data.iterations_run ?? 0,
        hard_violations_at_finish: data.hard_violations_at_finish ?? 0,
        move_log: [],
        seed: ctx.seed,
        engine: "cpsat",
        solver_status: data.solver_status ?? "UNKNOWN",
      };
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        throw new Error(`CP-SAT хизмат дар ${budgetMs}ms ҷавоб надод (timeout)`);
      }
      throw new Error(`CP-SAT хизматрасонӣ дастрас нест: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * Resolve which adapter to actually use, given what the caller asked for
 * and what's configured in the environment.
 *
 * - "local_search" (default): always the in-process engine. This is the
 *   production path today; nothing changes for existing callers who don't
 *   pass `engine` at all.
 * - "cpsat": if CPSAT_SERVICE_URL is unset, this throws rather than
 *   silently falling back — a caller who explicitly asked for CP-SAT must
 *   be told honestly that it isn't available, not handed a local-search
 *   result mislabeled as CP-SAT.
 * - "auto": prefers CP-SAT when configured, but falls back to local search
 *   (with a pushed warning) if the CP-SAT call fails for any reason —
 *   appropriate for a background/best-effort improvement pass, not for a
 *   benchmark or a run whose provenance must be exact.
 */
export function resolveOptimizerAdapter(
  requested: OptimizerEngine | "auto" | undefined,
  warnings: string[],
): OptimizerAdapter {
  const serviceUrl = Deno.env.get("CPSAT_SERVICE_URL");

  if (requested === "cpsat") {
    if (!serviceUrl) {
      throw new Error(
        "CP-SAT дархост шуд, вале CPSAT_SERVICE_URL конфигур нашудааст — хизмати CP-SAT дар ин муҳит насб нашудааст. " +
        "Ниг. services/cpsat-optimizer/README.md барои насб кардани хизмати алоҳида.",
      );
    }
    return new CPSATAdapter(serviceUrl);
  }

  if (requested === "auto" && serviceUrl) {
    const cpsat = new CPSATAdapter(serviceUrl);
    const localSearch = new LocalSearchAdapter();
    return {
      engine: "cpsat",
      async run(ctx) {
        try {
          return await cpsat.run(ctx);
        } catch (err) {
          warnings.push(
            `CP-SAT хизмат бо хато рӯбарӯ шуд, ба local-search бозгашт карда шуд: ${err instanceof Error ? err.message : String(err)}`,
          );
          return localSearch.run(ctx);
        }
      },
    };
  }

  return new LocalSearchAdapter();
}
