import { compareNumberLists } from '../../../../../../foundations/utils/compute/compareNumberLists';
import type { Report } from '../../../../structures/contract/types/operationOutcome';
import { EMPTY_LIST } from '../../../../structures/state/constants/empty';
import type { EngineState } from '../../../../structures/state/types/engineState';
import { readRef } from '../../utils/lifetimes/readRef';
import { toOccurrenceRef } from '../../utils/lifetimes/toOccurrenceRef';
import { compareReactionPaths } from './compareReactionPaths';

/**
 * Deliver the failures of handlers that survive, in the operation's order.
 * @param engineState - The engine after the settlement, committed or about to be discarded.
 * @returns The injection reports that precede a budget error.
 */
export function collectInjectionReports(
  engineState: EngineState,
): Extract<Report, { readonly host: unknown }>[] {
  const state = engineState.state;
  const injections = state?.injections;
  if (!state || !injections) return [];
  const failures = Array.from(injections.failures?.values() ?? EMPTY_LIST);
  failures.sort(
    (left, right) =>
      compareNumberLists(left.rank, right.rank) ||
      compareReactionPaths(left.path, right.path),
  );
  return failures.map(({ owner, report }) => {
    const ref = readRef(engineState, state, owner);
    return ref < 0 || !state.live[owner]
      ? report
      : { ...report, host: { ...report.host, ref: toOccurrenceRef(ref) } };
  });
}
