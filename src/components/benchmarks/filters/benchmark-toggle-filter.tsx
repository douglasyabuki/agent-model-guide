import { CheckIcon } from "lucide-react";
import type { ReactElement } from "react";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

/**
 * A labeled value for a benchmark toggle filter.
 *
 * @property label - Accessible and visible option label.
 * @property value - Controlled value represented by the option.
 */
export interface BenchmarkToggleFilterOption<T extends string> {
  label: string;
  value: T;
}

/**
 * Controlled selection, accessible group label, and available options; no implicit default.
 *
 * @property accentSelection - Adds a theme accent and checkmark to the selected option. Defaults to false.
 * @property label - Accessible label for the toggle group.
 * @property options - Available values in display order.
 * @property value - Currently selected value.
 * @property onChange - Called when the selected value changes; clearing is ignored.
 */
export interface BenchmarkToggleFilterProps<T extends string> {
  accentSelection?: boolean;
  label: string;
  options: readonly BenchmarkToggleFilterOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

/**
 * Renders a controlled single-selection filter with keyboard navigation.
 * @param props - Accessible label, options, current value, and change callback.
 * @returns Connected small toggle buttons; clearing the selection is ignored.
 */
export const BenchmarkToggleFilter = <T extends string>({
  accentSelection = false,
  label,
  options,
  value,
  onChange,
}: BenchmarkToggleFilterProps<T>): ReactElement => (
  <ToggleGroup
    aria-label={label}
    className={cn(
      "bg-background",
      accentSelection && "max-w-full items-stretch",
    )}
    onValueChange={(values) => {
      const [nextValue] = values;
      if (nextValue !== undefined) onChange(nextValue as T);
    }}
    size="sm"
    spacing={0}
    value={[value]}
    variant="outline"
  >
    {options.map((option) => (
      <ToggleGroupItem
        aria-label={option.label}
        className={cn(
          "min-w-10",
          accentSelection &&
            "aria-pressed:bg-accent aria-pressed:text-accent-foreground h-auto min-h-7 min-w-0 shrink py-1 whitespace-normal",
        )}
        key={option.value}
        value={option.value}
      >
        {accentSelection && (
          <CheckIcon
            aria-hidden="true"
            className="invisible group-aria-pressed/toggle:visible"
            data-icon="inline-start"
          />
        )}
        {option.label}
      </ToggleGroupItem>
    ))}
  </ToggleGroup>
);
