import type { LucideIcon } from "lucide-react";

export type ProviderKey = "lovable" | "groq" | "gemini";

export interface AgentConfig {
  key:            string;   // matches ai_logs.operation
  functionName:   string;   // supabase/functions/<name>
  label:          string;
  desc:           string;
  icon:           LucideIcon;
  color:          string;
  isAi:           boolean;  // false for ai-schedule-validate (misleadingly named, no AI)
  providers:      ProviderKey[]; // in fallback order
  models:         string[];      // hardcoded default models, in the same order as providers
  roles:          string[];      // roles allowed to trigger it
  tables:         string[];      // tables it reads/writes
  hasRateLimit:   boolean;
  hasModerationLog: boolean;
  hasCache:       boolean;
  persistsMeta:   string | null; // e.g. "quiz_sets.ai_generation_meta"
}

export interface ProviderConfig {
  key:     ProviderKey;
  label:   string;
  envVars: string[];
  color:   string;
}

export interface IntegrationConnectorConfig {
  key:         string;  // suffix of the system_settings key: integration_connector_<key>
  label:       string;
  desc:        string;
  icon:        LucideIcon;
  color:       string;
  category:    "gov" | "bank" | "office";
  syncKindLabel: string; // what a "sync now" click pretends to do, e.g. "донишҷӯён"
}
