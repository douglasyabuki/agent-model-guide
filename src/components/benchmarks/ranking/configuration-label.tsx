import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const EFFORT_TONE_CLASSES: Readonly<Partial<Record<string, string>>> = {
  none: "text-muted-foreground",
  minimal:
    "border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300",
  low: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  medium: "border-teal-500/35 bg-teal-500/10 text-teal-700 dark:text-teal-300",
  high: "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300",
  xhigh:
    "border-orange-500/45 bg-orange-500/15 text-orange-700 dark:text-orange-300",
  max: "border-red-500/50 bg-red-500/20 text-red-700 dark:text-red-300",
  ultra: "border-red-500/50 bg-red-500/20 text-red-700 dark:text-red-300",
};

/**
 * Shows a reasoning-effort level as a compact monospace badge.
 * Known levels use a cool-to-warm tint (low is sky, max is red); unknown
 * levels such as "default" keep a neutral outline. The text label always
 * names the level, so color is never the only cue.
 * @param props - Effort label and optional layout classes.
 * @returns An outline badge with the uppercase effort level.
 */
export const EffortBadge = ({
  effort,
  className,
}: {
  effort: string;
  className?: string;
}) => (
  <Badge
    className={cn(
      "shrink-0 font-mono text-[10px] leading-none uppercase [text-box:trim-both_cap_alphabetic]",
      EFFORT_TONE_CLASSES[effort.toLowerCase()],
      className,
    )}
    variant="outline"
  >
    {effort}
  </Badge>
);

/**
 * Shows a configuration's effort badge followed by its muted harness name.
 * @param props - Optional harness name, effort level, and layout classes.
 * @returns The badge and harness, or muted "Unspecified" when neither is published.
 */
export const ConfigurationLabel = ({
  harness,
  effort,
  className,
}: {
  harness?: string | null;
  effort?: string | null;
  className?: string;
}) => {
  if (!harness && !effort) {
    return (
      <span className={cn("text-muted-foreground text-xs", className)}>
        Unspecified
      </span>
    );
  }
  return (
    <span className={cn("flex min-w-0 items-center gap-1.5", className)}>
      {effort && <EffortBadge effort={effort} />}
      {harness && (
        <span className="text-muted-foreground truncate text-xs">
          {harness}
        </span>
      )}
    </span>
  );
};
