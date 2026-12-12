import { ChevronDown, ListFilter, SearchIcon, X } from "lucide-react";
import { type ReactElement, useId, useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import {
  type ModelConfigurationPreset,
  modelConfigurationPresetLabels,
} from "@/types-and-constants/dashboard-controls";

/**
 * A prepared configuration with a stable ID, effort label, and benchmark-specific tooltip.
 *
 * @property config - Stable configuration identifier.
 * @property effort - Full reasoning-effort label. Common levels are shortened visually.
 * @property harness - Optional harness name for distinguishing otherwise identical labels.
 * @property title - Tooltip text for the configuration option.
 */
export interface ModelConfigurationOption {
  config: string;
  effort: string;
  harness?: string | null;
  title: string;
}

/**
 * A model and its ordered configuration options.
 *
 * @property model - Model identifier shown in the filter.
 * @property rows - Configuration options in reasoning-effort order.
 */
export interface ModelConfigurationGroup {
  model: string;
  rows: readonly ModelConfigurationOption[];
}

/**
 * Prepared model groups and controlled configuration selection with presets.
 * All selection values and callbacks are required; search and menu state are local.
 *
 * @property preset - Shareable preset the current selection starts from.
 * @property modified - Whether manual edits diverge from the preset; the trigger then reads "Custom selection".
 * @property grokBuildCount - Configurations matched to the Grok Build catalog; the preset is disabled at zero.
 * @property includedCount - Configurations matched to the included usage pool; the preset is disabled at zero.
 * @property hiddenConfigIds - Configuration ids hidden by the efficiency view.
 * @property models - Prepared model groups and configuration options.
 * @property selectedConfigs - Configuration ids currently selected by the user.
 * @property totalCount - Total number of available configurations.
 * @property onPresetChange - Applies a preset and discards manual edits.
 * @property onToggleConfigs - Selects every given configuration when any is unselected, otherwise deselects them all.
 * @property onToggleLevels - Applies the selected levels for one model.
 * @property onHideAll - Clears the current configuration selection.
 */
export interface ModelConfigurationFilterProps {
  preset: ModelConfigurationPreset;
  modified: boolean;
  grokBuildCount: number;
  includedCount: number;
  hiddenConfigIds: ReadonlySet<string>;
  models: readonly ModelConfigurationGroup[];
  selectedConfigs: ReadonlySet<string>;
  totalCount: number;
  onPresetChange: (preset: ModelConfigurationPreset) => void;
  onToggleConfigs: (configs: readonly string[]) => void;
  onToggleLevels: (
    configs: readonly string[],
    selectedConfigs: ReadonlySet<string>,
  ) => void;
  onHideAll: () => void;
}

const formatEffortLabel = (effort: string): string => {
  switch (effort.toLowerCase()) {
    case "minimal":
      return "min";
    case "medium":
      return "med";
    default:
      return effort;
  }
};

// Checkbox and label share one hover area that previews the click: a checked box
// previews being unchecked, and a dimmed (unselected) name previews being selected.
const toggleAllClassName =
  "flex min-w-0 flex-1 items-center gap-2 [&:hover_[data-slot=label][data-selection=none]]:text-foreground [&:hover_[data-slot=checkbox][data-checked]]:border-dashed [&:hover_[data-slot=checkbox][data-checked]]:bg-transparent [&:hover_[data-slot=checkbox][data-checked]_*]:text-muted-foreground";

// While a model's toggle-all area is hovered, its levels preview the bulk toggle.
const levelSelectPreviewClassName =
  "group-has-[[data-slot=toggle-all]:hover]/model:bg-muted";
const levelRemovePreviewClassName =
  "group-has-[[data-slot=toggle-all]:hover]/model:border-dashed group-has-[[data-slot=toggle-all]:hover]/model:bg-transparent group-has-[[data-slot=toggle-all]:hover]/model:**:text-muted-foreground";

const modelRowClassName =
  "focus:text-foreground focus:**:text-foreground data-highlighted:text-foreground data-highlighted:**:text-foreground flex-col items-stretch gap-2 px-1.5 py-2 focus:bg-transparent data-highlighted:bg-transparent";

/**
 * Renders the shared model and reasoning-effort selector as one menu.
 * The trigger names the active preset, or "Custom selection" after manual edits,
 * followed by the selected count. Inside, presets sit above the model list, whose
 * header holds "Clear" and whose tri-state row above the list toggles every visible match.
 * @param props - Prepared options, controlled selection, and selection callbacks.
 * @returns A searchable menu with labeled controls and instance-specific checkbox IDs.
 */
export const ModelConfigurationFilter = ({
  preset,
  modified,
  grokBuildCount,
  includedCount,
  hiddenConfigIds,
  models,
  selectedConfigs,
  totalCount,
  onPresetChange,
  onToggleConfigs,
  onToggleLevels,
  onHideAll,
}: ModelConfigurationFilterProps): ReactElement => {
  const filterId = useId();
  const [searchQuery, setSearchQuery] = useState("");
  const normalizedSearchQuery = searchQuery.trim().toLowerCase();
  const visibleModels = useMemo(
    () =>
      normalizedSearchQuery.length === 0
        ? models
        : models.filter((modelGroup) =>
            modelGroup.model.toLowerCase().includes(normalizedSearchQuery),
          ),
    [models, normalizedSearchQuery],
  );

  const visibleConfigIds = visibleModels.flatMap((modelGroup) =>
    modelGroup.rows.map((row) => row.config),
  );
  const selectedVisibleCount = visibleConfigIds.filter((config) =>
    selectedConfigs.has(config),
  ).length;
  const hasSearchQuery = normalizedSearchQuery.length > 0;

  const scopeLabel = modified
    ? "Custom selection"
    : modelConfigurationPresetLabels[preset];
  const presetCounts: Record<ModelConfigurationPreset, number> = {
    all: totalCount,
    "grok-build": grokBuildCount,
    included: includedCount,
  };
  const presets: readonly ModelConfigurationPreset[] = [
    "all",
    "grok-build",
    "included",
  ];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label={`${scopeLabel}, ${selectedConfigs.size} of ${totalCount} configurations selected`}
            variant="outline"
          />
        }
      >
        <ListFilter aria-hidden data-icon="inline-start" />
        {scopeLabel}
        <Badge className="font-mono tabular-nums" variant="secondary">
          {selectedConfigs.size}/{totalCount}
        </Badge>
        <ChevronDown aria-hidden data-icon="inline-end" />
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className="w-80 max-w-(--available-width)"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>Preset</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            onValueChange={(value: ModelConfigurationPreset) =>
              onPresetChange(value)
            }
            value={modified ? "" : preset}
          >
            {presets.map((option) => (
              <DropdownMenuRadioItem
                disabled={option !== "all" && presetCounts[option] === 0}
                key={option}
                value={option}
              >
                {modelConfigurationPresetLabels[option]}
                <span className="text-muted-foreground ml-auto font-mono text-xs tabular-nums">
                  {presetCounts[option]}
                </span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          {modified && (
            <p className="text-muted-foreground px-1.5 py-1 text-xs">
              Custom selection. Choose a preset to reset.
            </p>
          )}
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        <DropdownMenuGroup>
          <div className="flex items-center justify-between gap-2">
            <DropdownMenuLabel>Models</DropdownMenuLabel>
            <DropdownMenuItem
              aria-label="Clear selected configurations"
              className="text-muted-foreground py-0.5 text-xs"
              closeOnClick={false}
              disabled={selectedConfigs.size === 0}
              onClick={onHideAll}
            >
              Clear
            </DropdownMenuItem>
          </div>
          <div className="px-1.5 pb-1">
            <InputGroup>
              <InputGroupInput
                aria-label="Search models"
                onKeyDown={(event) => {
                  if (
                    event.key.length === 1 &&
                    !event.ctrlKey &&
                    !event.metaKey &&
                    !event.altKey
                  ) {
                    event.stopPropagation();
                  }
                }}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search models..."
                type="text"
                value={searchQuery}
              />
              <InputGroupAddon>
                <SearchIcon aria-hidden />
              </InputGroupAddon>
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  className={cn(searchQuery.length > 0 ? "flex" : "hidden")}
                  aria-label="Clear model search"
                  onClick={() => setSearchQuery("")}
                >
                  <X />
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </div>
          {visibleModels.length > 0 && (
            <DropdownMenuItem
              closeOnClick={false}
              className={modelRowClassName}
            >
              <div className="flex min-w-0 items-center gap-2">
                <div className={toggleAllClassName} data-slot="toggle-all">
                  <Checkbox
                    aria-label={
                      hasSearchQuery
                        ? `Select all ${visibleModels.length} matching model${visibleModels.length === 1 ? "" : "s"}`
                        : "Select all models"
                    }
                    checked={selectedVisibleCount === visibleConfigIds.length}
                    id={`${filterId}-all`}
                    indeterminate={
                      selectedVisibleCount > 0 &&
                      selectedVisibleCount < visibleConfigIds.length
                    }
                    onCheckedChange={() => onToggleConfigs(visibleConfigIds)}
                  />
                  <Label
                    className="min-w-0 flex-1 truncate font-medium"
                    htmlFor={`${filterId}-all`}
                  >
                    {hasSearchQuery
                      ? `All matching “${searchQuery.trim()}”`
                      : "All models"}
                  </Label>
                </div>
                <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                  {selectedVisibleCount}/{visibleConfigIds.length}
                </span>
              </div>
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        <DropdownMenuGroup className="flex max-h-80 flex-col gap-1 overflow-y-auto">
          {visibleModels.length === 0 ? (
            <div className="text-muted-foreground px-2 py-3 text-sm">
              No models found.
            </div>
          ) : (
            visibleModels.map((modelGroup) => {
              const configIds = modelGroup.rows.map((row) => row.config);
              const selectedLevelIds = configIds.filter((config) =>
                selectedConfigs.has(config),
              );
              const selectedLevelCount = selectedLevelIds.length;
              const totalLevelCount = modelGroup.rows.length;
              const hiddenLevelCount = modelGroup.rows.filter((row) =>
                hiddenConfigIds.has(row.config),
              ).length;
              const effortLabels = modelGroup.rows.map((row) =>
                formatEffortLabel(row.effort),
              );

              return (
                <DropdownMenuItem
                  closeOnClick={false}
                  className={cn("group/model", modelRowClassName)}
                  key={modelGroup.model}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <div className={toggleAllClassName} data-slot="toggle-all">
                      <Checkbox
                        aria-label={`Select all ${modelGroup.model} levels`}
                        checked={selectedLevelCount === totalLevelCount}
                        id={`${filterId}-${modelGroup.model}`}
                        indeterminate={
                          selectedLevelCount > 0 &&
                          selectedLevelCount < totalLevelCount
                        }
                        onCheckedChange={() => onToggleConfigs(configIds)}
                      />
                      <Label
                        className="data-[selection=none]:data-[slot=label]:text-muted-foreground min-w-0 flex-1 truncate font-medium"
                        data-selection={
                          selectedLevelCount === 0 ? "none" : undefined
                        }
                        htmlFor={`${filterId}-${modelGroup.model}`}
                      >
                        {modelGroup.model}
                      </Label>
                    </div>

                    {hiddenLevelCount > 0 && (
                      <Badge className="shrink-0" variant="secondary">
                        {hiddenLevelCount} level
                        {hiddenLevelCount === 1 ? "" : "s"} hidden
                      </Badge>
                    )}

                    <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                      {selectedLevelCount}/{totalLevelCount}
                    </span>
                  </div>

                  <ToggleGroup
                    aria-label={`${modelGroup.model} configurations`}
                    className="ml-6 w-auto flex-wrap"
                    multiple
                    onValueChange={(values) =>
                      onToggleLevels(configIds, new Set(values))
                    }
                    size="sm"
                    spacing={1}
                    value={selectedLevelIds}
                    variant="outline"
                  >
                    {modelGroup.rows.map((row, index) => {
                      const label = effortLabels[index];
                      const harness = row.harness ? ` · ${row.harness}` : "";
                      const showHarness =
                        effortLabels.indexOf(label) !==
                        effortLabels.lastIndexOf(label);

                      return (
                        <ToggleGroupItem
                          aria-label={`${modelGroup.model} · ${row.effort}${harness}`}
                          className={cn(
                            "aria-pressed:hover:**:text-muted-foreground max-w-full rounded-md px-2 aria-pressed:hover:border-dashed aria-pressed:hover:bg-transparent motion-reduce:transition-none",
                            selectedLevelCount < totalLevelCount
                              ? levelSelectPreviewClassName
                              : levelRemovePreviewClassName,
                          )}
                          key={row.config}
                          pressed={selectedLevelIds.includes(row.config)}
                          size="sm"
                          title={row.title}
                          value={row.config}
                        >
                          <span className="truncate">
                            {label}
                            {showHarness ? harness : null}
                          </span>
                        </ToggleGroupItem>
                      );
                    })}
                  </ToggleGroup>
                </DropdownMenuItem>
              );
            })
          )}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
