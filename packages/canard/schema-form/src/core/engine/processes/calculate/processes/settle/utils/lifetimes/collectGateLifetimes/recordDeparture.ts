import type { OccurrenceRef } from '../../../../../structures/contract/types/calculator';
import type { SettledOutcome } from '../../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import { listPreviousSubtree } from '../listPreviousSubtree';
import { readLifetimeOriginal } from '../readLifetimeOriginal';
import { toOccurrenceRef } from '../toOccurrenceRef';

/**
 * List a previous lifetime that ended and every contained one once, using its published layout.
 * @param engineState - The old published readings and current lifetime map; read only (`endLifetime` ends them).
 * @param state - The committed state.
 * @param root - The lifetime whose admission ended.
 * @param ended - The operation's unique departures.
 */
export function recordDeparture(engineState: EngineState, state: State, root: OccurrenceRef, ended: Map<OccurrenceRef, SettledOutcome['departures'][number]>): void {
  if (ended.has(root)) return;
  for (const previous of listPreviousSubtree(engineState, root, [])) {
    const ref = toOccurrenceRef(previous);
    if (!ended.has(ref)) ended.set(ref, { ref, original: readLifetimeOriginal(engineState, state, ref, true) });
  }
}
