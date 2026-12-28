import type { State } from '../../../structures/state/types/state';

/** Counters that never go back: a stamp of an undone operation stays, and no later one may repeat it. */
const COUNTERS = [
  'operation',
  'revision',
  'observation',
  'containerRevision',
] as const;

/** What the counters of a form showed. */
export type Counters = Readonly<Record<(typeof COUNTERS)[number], number>>;

/**
 * Copy the counters of a form.
 * @param state - The form; read only.
 * @returns What they show.
 */
export const copyCounters = ({
  operation,
  revision,
  observation,
  containerRevision,
}: State): Counters => ({
  operation,
  revision,
  observation,
  containerRevision,
});

/**
 * List the counters an undone input turned back, and a baseline that is not the operation to come.
 * @param state - The form after the input was undone.
 * @param before - The counters before the input.
 * @returns One line per counter.
 */
export function listCounterDifferences(
  state: State,
  before: Counters,
): string[] {
  const turnedBack = COUNTERS.filter((name) => state[name] < before[name]);
  const names: string[] = [...turnedBack];
  // The next operation compares liveness with the restored form.
  if (state.baselineOp !== state.operation + 1) names.push('baselineOp');
  return names.map((name) => 'state.' + name);
}
