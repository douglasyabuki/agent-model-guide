import type { PerformanceRankingMode } from "@/types-and-constants/performance-ranking";

/** The set of models eligible for a benchmark comparison. */
export type ModelConfigurationPreset = "all" | "grok-build" | "included";

/** Display labels shared by Picks and the benchmark model menu. */
export const modelConfigurationPresetLabels: Record<
  ModelConfigurationPreset,
  string
> = {
  all: "All benchmark models",
  "grok-build": "All Grok Build models",
  included: "Included models only",
};

/**
 * Shareable controls supplied to a dashboard.
 * @property modelPreset - Starting scope for the model configuration filter.
 * @property efficient - Whether to hide outperformed configurations.
 * @property detail - Best per model or every configuration.
 * @property onChange - Commits a change to one or more of these controls.
 */
export interface DashboardControls {
  modelPreset: ModelConfigurationPreset;
  efficient: boolean;
  detail: PerformanceRankingMode;
  onChange: (
    change: Partial<
      Pick<DashboardControls, "modelPreset" | "efficient" | "detail">
    >,
  ) => void;
}
