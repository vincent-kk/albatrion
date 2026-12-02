import { measureRound } from './measureRound';
import { prepareComparison } from './prepareComparison';
import { summarizeSamples } from './summarizeSamples';
import type { Arm, Selection } from './types';

/** A warmed scenario and its collected paired observations. */
type Comparison = Awaited<ReturnType<typeof prepareComparison>>;

/**
 * Summarize each pair after dividing its summed slot times within each round.
 * @param comparison - Roster and all accepted observations at one scenario size
 * @returns Ratios and marginal per-operation guides for runnable arms
 */
function summarizeComparison({
  scenario,
  size,
  runnable,
  unavailable,
  samples,
}: Comparison) {
  const ratios =
    samples.length === 0
      ? []
      : runnable.flatMap(({ name: numerator }, index) =>
          runnable
            .slice(index + 1)

            .map(({ name: denominator }) => ({
              numerator,
              denominator,
              ...summarizeSamples(
                samples.map(
                  ({ durations }) =>
                    durations.get(numerator)! / durations.get(denominator)!,
                ),
              ),
              rounds: samples.length,
            })),
        );
  return {
    scenario,
    size,
    ratios,
    unavailable,
    ...(samples.length && {
      guideMsPerOperation: Object.fromEntries(
        runnable.map(({ name }) => [
          name,
          summarizeSamples(
            samples.map(
              ({ operations, durations }) =>
                durations.get(name)! / (operations * 2),
            ),
          ).median,
        ]),
      ),
    }),
  };
}

/**
 * Cycle all scenarios inside each round and summarize paired speed ratios.
 * @param arms - Ordered frozen arm roster
 * @param selection - Scenario-size pairs in command order
 * @param rounds - Positive number of accepted observations per runnable pair
 * @param minMs - Minimum timed duration per arm slot
 * @param collect - Forced collection before every timed execution
 * @returns Scenario tables and per-arm capability failures
 */
export async function runComparison(
  arms: readonly Arm[],
  selection: readonly Selection[],
  rounds: number,
  minMs: number,
  collect: () => void,
) {
  const comparisons: Comparison[] = [];
  for (const row of selection)
    comparisons.push(await prepareComparison(row, arms, minMs, collect));
  for (let round = -1; round < rounds; round++)
    for (const entry of comparisons) {
      if (entry.runnable.length < 2) continue;
      const sample = await measureRound(
        entry.workload,
        entry.runnable,
        minMs,
        entry.operations,
        collect,
      );
      if (round >= 0) entry.samples.push(sample);
      entry.operations = sample.operations;
    }
  return comparisons.map(summarizeComparison);
}
