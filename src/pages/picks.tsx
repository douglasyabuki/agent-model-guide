import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ClockAlert, Info } from "lucide-react";
import { useMemo, useState } from "react";

import { AppLink } from "@/components/app-link";
import { BenchmarkMark } from "@/components/benchmarks/benchmark-mark";
import {
  CatalogStatus,
  RetryStatus,
} from "@/components/benchmarks/benchmark-query-status";
import { BenchmarkToggleFilter } from "@/components/benchmarks/filters/benchmark-toggle-filter";
import { MeasurementValue } from "@/components/benchmarks/measurement-value";
import {
  ConfigurationLabel,
  EffortBadge,
} from "@/components/benchmarks/ranking/configuration-label";
import { ScoreBar } from "@/components/benchmarks/ranking/score-bar";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { AiCodingDailyService } from "@/services/ai-coding-daily";
import { DeepSweService } from "@/services/deep-swe";
import { FrontierCodeService } from "@/services/frontier-code";
import { GrokBuildService } from "@/services/grok-build";
import { RampSweBenchService } from "@/services/ramp-swe-bench";
import { TerminalBenchService } from "@/services/terminal-bench";
import {
  type BenchmarkId,
  benchmarkSources,
  getBenchmarkLabel,
} from "@/types-and-constants/benchmark-sources";
import type { CostLeaderboardRow } from "@/types-and-constants/cost-leaderboard";
import {
  type ModelConfigurationPreset,
  modelConfigurationPresetLabels,
} from "@/types-and-constants/dashboard-controls";
import type { GrokBuildModelPrice } from "@/types-and-constants/grok-build";
import { formatAiCodingDailyScore } from "@/utils/ai-coding-daily";
import { getBenchmarkDefaults, getBenchmarkUrl } from "@/utils/benchmark-route";
import {
  comparePicksRows,
  getBenchmarkConfigurationView,
  getCatalogConfigIds,
  projectDeepSweRow,
  projectFrontierCodeRow,
} from "@/utils/benchmark-selection";
import { formatChartPercentage } from "@/utils/chart";
import { formatLeaderboardCost } from "@/utils/cost-leaderboard";
import { formatLongDate, getPublicationFreshness } from "@/utils/date";
import {
  formatCost as formatDeepSweCost,
  formatScore as formatDeepSweScore,
} from "@/utils/deep-swe";
import {
  formatFrontierCodeCost,
  formatFrontierCodeScore,
  getFrontierCodePublicationDate,
  getFrontierCodeRows,
} from "@/utils/frontier-code";

interface PicksCandidate {
  id: BenchmarkId;
  rows: readonly CostLeaderboardRow[] | undefined;
  date: string | undefined;
  /** Whether the date is a publisher update or the source's most recent run. */
  dateKind: "updated" | "latest-run";
  resolved: boolean;
  error: boolean;
  fetching: boolean;
  retry: () => void;
}

type PicksModelPreset = Exclude<ModelConfigurationPreset, "all">;

const PICKS_MODEL_OPTIONS = (["grok-build", "included"] as const).map(
  (value) => ({ label: modelConfigurationPresetLabels[value], value }),
);

/** Placeholder rows shown while a card loads its results. */
const SKELETON_ROWS = 3;

/** Fades content in as it replaces its loading placeholder. */
const REVEAL_CLASS_NAME =
  "animate-in fade-in-0 duration-300 ease-out motion-reduce:animate-none";

const formatPercentage = (score: number) => formatChartPercentage(score * 100);

const formatters: Record<
  BenchmarkId,
  { score: (score: number) => string; cost: (cost: number) => string }
> = {
  "terminal-bench": { score: formatPercentage, cost: formatLeaderboardCost },
  "deep-swe": { score: formatDeepSweScore, cost: formatDeepSweCost },
  "frontier-code": {
    score: formatFrontierCodeScore,
    cost: formatFrontierCodeCost,
  },
  "ai-coding-daily": {
    score: formatAiCodingDailyScore,
    cost: formatLeaderboardCost,
  },
  "ramp-swe-bench": { score: formatPercentage, cost: formatLeaderboardCost },
};

const getSourceLabel = (id: BenchmarkId) =>
  getBenchmarkLabel(id, undefined, benchmarkSources[id].subset);

const ViewBenchmark = ({
  id,
  modelPreset,
  waiting,
  className,
}: {
  id: BenchmarkId;
  modelPreset: PicksModelPreset;
  waiting?: boolean;
  className?: string;
}) => (
  <AppLink
    className={cn("group/view", className)}
    data-restore-pending={waiting ? "" : undefined}
    id={`view-benchmark-${id}`}
    href={getBenchmarkUrl({
      ...getBenchmarkDefaults(id),
      modelPreset,
      efficient: true,
      detail: "all",
    })}
  >
    View benchmark
    <ArrowRight
      aria-hidden="true"
      className="size-4 transition-transform group-hover/view:translate-x-0.5 motion-reduce:transition-none"
    />
    <span className="sr-only"> {getSourceLabel(id)}</span>
  </AppLink>
);

/** Shows the source date, with the run-date caveat for run-based sources. */
const SourceDate = ({
  candidate,
  stale,
}: {
  candidate: PicksCandidate;
  stale: boolean;
}) => {
  const formatted = formatLongDate(candidate.date);
  const source = benchmarkSources[candidate.id];
  const reason = "coverageReason" in source ? source.coverageReason : undefined;
  if (!formatted) return <span>Date unavailable</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span className={cn(stale && "text-destructive")}>
        {candidate.dateKind === "latest-run" ? "Latest run" : "Updated"}{" "}
        {formatted}
      </span>
      {reason && (
        <Tooltip>
          <TooltipTrigger
            aria-label={`About this date: ${reason}`}
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring inline-grid size-5 place-items-center rounded-sm outline-none focus-visible:ring-2"
            type="button"
          >
            <Info aria-hidden="true" className="size-3.5" />
          </TooltipTrigger>
          <TooltipContent className="max-w-64">{reason}</TooltipContent>
        </Tooltip>
      )}
    </span>
  );
};

const CandidateError = ({ candidate }: { candidate: PicksCandidate }) =>
  candidate.error ? (
    <RetryStatus busy={candidate.fetching} retry={candidate.retry}>
      {candidate.resolved
        ? "Couldn’t refresh this benchmark. Showing the last loaded results."
        : "Couldn’t verify this benchmark’s date or results."}
    </RetryStatus>
  ) : null;

/** Decorative placeholder rows sized like the picks table. */
const PicksTableSkeleton = () => (
  <div aria-hidden="true" className="flex flex-col">
    <div className="flex h-8 items-center border-b">
      <Skeleton className="h-3 w-16 motion-reduce:animate-none" />
    </div>
    {Array.from({ length: SKELETON_ROWS }, (_, row) => (
      <div
        key={row}
        className="flex h-11 items-center gap-4 border-b last:border-b-0"
      >
        <Skeleton className="h-4 w-1/4 motion-reduce:animate-none" />
        <Skeleton className="hidden h-3.5 w-1/5 motion-reduce:animate-none md:block" />
        <Skeleton className="ml-auto h-2 w-1/4 motion-reduce:animate-none sm:ml-0 sm:flex-1" />
        <Skeleton className="h-4 w-12 motion-reduce:animate-none" />
      </div>
    ))}
  </div>
);

const PicksCard = ({
  candidate,
  catalog,
  catalogFailed,
  modelPreset,
  today,
}: {
  candidate: PicksCandidate;
  catalog: readonly GrokBuildModelPrice[] | undefined;
  catalogFailed: boolean;
  modelPreset: PicksModelPreset;
  today: Date;
}) => {
  const { id, rows, resolved, error } = candidate;
  const freshness = resolved
    ? getPublicationFreshness(candidate.date, today)
    : undefined;
  const stale = freshness === "older" || freshness === "unavailable";
  const source = benchmarkSources[id];
  const format = formatters[id];
  const headingId = `picks-${id}`;
  const picks = useMemo(() => {
    if (!catalog || !rows) return undefined;
    return getBenchmarkConfigurationView(rows, (row) => row, {
      preset: getCatalogConfigIds(rows, catalog)[modelPreset],
      efficient: true,
    }).visibleRows.sort(comparePicksRows);
  }, [rows, catalog, modelPreset]);
  const loadingDate = !resolved && !error;
  const loadingPicks = !picks && !error && !catalogFailed;

  return (
    <Card
      aria-busy={loadingDate || loadingPicks}
      aria-labelledby={headingId}
      className={cn(
        "transition-colors duration-300 motion-reduce:transition-none",
        stale && "bg-muted/40",
      )}
      role="region"
      size="sm"
    >
      <CardHeader className="items-center">
        <div className="flex min-w-0 items-start gap-3">
          <BenchmarkMark id={id} />
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <CardTitle className="text-base font-semibold tracking-tight">
                <h2 id={headingId}>{getSourceLabel(id)}</h2>
              </CardTitle>
              {loadingDate && (
                <Skeleton
                  aria-hidden="true"
                  className="h-3 w-32 self-center motion-reduce:animate-none"
                />
              )}
              {resolved && (
                <CardDescription
                  className={cn(
                    "flex flex-wrap items-center gap-x-2 gap-y-1 text-xs",
                    REVEAL_CLASS_NAME,
                  )}
                >
                  <SourceDate candidate={candidate} stale={stale} />
                  {stale && (
                    <Badge variant="destructive">
                      <ClockAlert aria-hidden="true" data-icon="inline-start" />
                      Outside the 1-month freshness window
                    </Badge>
                  )}
                </CardDescription>
              )}
            </div>
            <p className="text-muted-foreground max-w-3xl text-xs leading-5">
              {source.scope}
            </p>
          </div>
        </div>
        <CardAction className="self-center">
          <ViewBenchmark
            id={id}
            modelPreset={modelPreset}
            waiting={loadingDate}
          />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <CandidateError candidate={candidate} />
        {loadingPicks && (
          <div role="status">
            <span className="sr-only">Loading results</span>
            <PicksTableSkeleton />
          </div>
        )}
        {picks?.length === 0 && (
          <p className={cn("text-muted-foreground text-sm", REVEAL_CLASS_NAME)}>
            {modelPreset === "included"
              ? "No included-model results for this benchmark"
              : "No Grok Build configurations in this benchmark"}
          </p>
        )}
        {picks && picks.length > 0 && (
          <Table aria-labelledby={headingId} className={REVEAL_CLASS_NAME}>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="text-muted-foreground h-8 pl-0 text-xs md:w-[28%]">
                  Model
                </TableHead>
                <TableHead className="text-muted-foreground hidden h-8 w-px text-xs md:table-cell">
                  Effort
                </TableHead>
                <TableHead className="text-muted-foreground hidden h-8 text-xs lg:table-cell">
                  Harness
                </TableHead>
                <TableHead className="text-muted-foreground h-8 text-xs sm:w-[34%]">
                  {source.scoreLabel}
                </TableHead>
                <TableHead className="text-muted-foreground h-8 pr-0 text-right text-xs">
                  {source.costLabel}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {picks.map((row) => (
                <TableRow key={row.config}>
                  <TableCell className="max-w-0 py-1.5 pl-0">
                    <span
                      className="block truncate font-medium"
                      title={row.model}
                    >
                      {row.model}
                    </span>
                    <ConfigurationLabel
                      className="text-muted-foreground mt-0.5 text-xs md:hidden"
                      effort={row.effort}
                      harness={row.harness}
                    />
                    {row.harness && (
                      <span
                        className="text-muted-foreground mt-0.5 hidden truncate text-xs md:block lg:hidden"
                        title={row.harness}
                      >
                        {row.harness}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="hidden py-1.5 md:table-cell">
                    {row.effort ? (
                      <EffortBadge effort={row.effort} />
                    ) : (
                      <span className="text-muted-foreground text-xs">—</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden max-w-0 py-1.5 lg:table-cell">
                    <span
                      className="text-muted-foreground block truncate text-xs"
                      title={row.harness ?? undefined}
                    >
                      {row.harness ?? "—"}
                    </span>
                  </TableCell>
                  <TableCell className="py-1.5 [&_[data-score-track]]:hidden sm:[&_[data-score-track]]:block">
                    <ScoreBar
                      model={row.model}
                      score={row.score}
                      value={format.score(row.score)}
                    />
                  </TableCell>
                  <TableCell className="py-1.5 pr-0 text-right [&>div]:items-end">
                    <MeasurementValue
                      value={row.cost === null ? "—" : format.cost(row.cost)}
                      note={row.cost === null ? "Unavailable" : undefined}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
};

/**
 * Shows Grok Build picks for every benchmark, defaulting to all catalog models.
 * Cards keep a fixed source order and load independently, each with its own
 * placeholders, so none moves as requests finish. Benchmarks without an
 * update or run in the past month are flagged as outside the freshness window.
 * @returns The shortlist home page with one card per benchmark.
 */
export const PicksPage = () => {
  const [modelPreset, setModelPreset] =
    useState<PicksModelPreset>("grok-build");
  const terminal = useQuery(TerminalBenchService.getLeaderboard());
  const deep = useQuery(
    DeepSweService.getLeaderboard(benchmarkSources["deep-swe"].versions[0]),
  );
  const frontier = useQuery(
    FrontierCodeService.getLeaderboard(
      benchmarkSources["frontier-code"].versions[0],
    ),
  );
  const history = useQuery(FrontierCodeService.getChangelog());
  const codingDaily = useQuery(AiCodingDailyService.getLeaderboard());
  const ramp = useQuery(RampSweBenchService.getLeaderboard());
  const catalog = useQuery(GrokBuildService.getModelPrices());
  const deepRows = useMemo(
    () => deep.data?.rows.map(projectDeepSweRow),
    [deep.data],
  );
  const frontierRows = useMemo(
    () =>
      frontier.data &&
      getFrontierCodeRows(
        frontier.data,
        benchmarkSources["frontier-code"].subset,
      ).map(projectFrontierCodeRow),
    [frontier.data],
  );
  const frontierDate = getFrontierCodePublicationDate(
    history.data,
    frontier.data?.models ?? [],
  );
  const candidates: PicksCandidate[] = [
    {
      id: "terminal-bench",
      rows: terminal.data?.rows,
      date: terminal.data?.updatedAt,
      dateKind: "updated",
      resolved: !!terminal.data,
      error: terminal.isError,
      fetching: terminal.isFetching,
      retry: () => void terminal.refetch(),
    },
    {
      id: "ai-coding-daily",
      rows: codingDaily.data?.rows,
      date: codingDaily.data?.latestRun,
      dateKind: "latest-run",
      resolved: !!codingDaily.data,
      error: codingDaily.isError,
      fetching: codingDaily.isFetching,
      retry: () => void codingDaily.refetch(),
    },
    {
      id: "ramp-swe-bench",
      rows: ramp.data?.rows,
      date: ramp.data?.latestRun,
      dateKind: "latest-run",
      resolved: !!ramp.data,
      error: ramp.isError,
      fetching: ramp.isFetching,
      retry: () => void ramp.refetch(),
    },
    {
      id: "frontier-code",
      rows: frontierRows,
      date: frontierDate,
      dateKind: "updated",
      resolved: !!frontier.data && !!history.data,
      error: frontier.isError || history.isError,
      fetching: frontier.isFetching || history.isFetching,
      retry: () => {
        if (frontier.isError) void frontier.refetch();
        if (history.isError) void history.refetch();
      },
    },
    {
      id: "deep-swe",
      rows: deepRows,
      date: deep.data?.generated_at,
      dateKind: "updated",
      resolved: !!deep.data,
      error: deep.isError,
      fetching: deep.isFetching,
      retry: () => void deep.refetch(),
    },
  ];
  const today = new Date();
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8">
      <header className="flex max-w-2xl flex-col gap-2">
        <p className="text-primary font-mono text-xs font-medium tracking-wider uppercase">
          Shortlist · 1-month freshness window
        </p>
        <h1 className="text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
          Grok Build shortlist
        </h1>
        <p className="text-muted-foreground text-sm sm:text-base">
          The most cost-efficient Grok Build configurations on each benchmark.
          Included models draw from your weekly usage pool.
        </p>
      </header>
      <div className="flex flex-col items-start gap-3">
        <BenchmarkToggleFilter
          accentSelection
          label="Grok Build models to compare"
          onChange={setModelPreset}
          options={PICKS_MODEL_OPTIONS}
          value={modelPreset}
        />
        {catalog.isError && <CatalogStatus query={catalog} />}
      </div>
      <div className="flex flex-col gap-4">
        {candidates.map((candidate) => (
          <PicksCard
            key={candidate.id}
            candidate={candidate}
            catalog={catalog.data}
            catalogFailed={catalog.isError && !catalog.data}
            modelPreset={modelPreset}
            today={today}
          />
        ))}
      </div>
    </div>
  );
};
