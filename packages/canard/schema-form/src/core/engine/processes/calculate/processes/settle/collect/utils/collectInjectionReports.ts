import type { Report } from '../../../../structures/contract/types/operationOutcome';
import { EMPTY_LIST } from '../../../../structures/state/constants/empty';
import type { EngineState } from '../../../../structures/state/types/engineState';
import { compareReactionPaths } from '../../utils/budget/compareReactionPaths';
import { readRef } from '../../utils/lifetimes/readRef';
import { toOccurrenceRef } from '../../utils/lifetimes/toOccurrenceRef';

/**
 * Deliver callback warnings and surviving declaration failures in the operation's order (MODEL 228, 432).
 * @param state - The engine after accepting the chosen checkpoint.
 * @returns The injection reports that precede a budget error.
 */
export function collectInjectionReports(state: EngineState): Report[] {
  const form = state.form;
  const injections = form?.injections;
  if (!form || !injections) return [];
  const failures = Array.from(injections.failures?.values() ?? EMPTY_LIST);
  failures.sort((left, right) => left.rule.rank - right.rule.rank || compareReactionPaths(left.path, right.path));
  const warnings: readonly Report[] = injections.warnings ?? EMPTY_LIST;
  return warnings.concat(failures.map(({ owner, report }) => {
    const ref = readRef(state, form, owner);
    return ref < 0 || !form.live[owner] ? report : { ...report, host: { ...report.host, ref: toOccurrenceRef(ref) } };
  }));
}
