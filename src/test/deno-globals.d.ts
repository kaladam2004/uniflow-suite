// Minimal ambient shim so `tsc -p tsconfig.app.json` can type-check test
// files that import Supabase Edge Function modules (Deno runtime) — those
// modules are normally only type-checked by `deno check`, which has Deno's
// full global types built in. This repo's tsconfig.app.json has no Deno lib,
// so without this shim, importing _optimizerAdapter.ts (which reads
// Deno.env.get) from a Vitest test file fails with "Cannot find name 'Deno'".
// Scoped to exactly what's actually used — not a general Deno type polyfill.
declare const Deno: {
  env: { get(key: string): string | undefined };
};
