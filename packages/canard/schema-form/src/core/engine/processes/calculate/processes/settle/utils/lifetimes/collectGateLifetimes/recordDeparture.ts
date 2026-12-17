import type { OccurrenceRef } from '../../../../../structures/contract/types/formEngine';
import type { SettledOutcome } from '../../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { Form } from '../../../../../structures/state/types/form';
import { listPreviousSubtree } from '../listPreviousSubtree';
import { readLifetimeOriginal } from '../readLifetimeOriginal';
import { toOccurrenceRef } from '../toOccurrenceRef';

/**
 * End a previous lifetime and every contained lifetime once, using its published layout.
 * @param state - The old published readings and current lifetime map.
 * @param form - The committed form.
 * @param root - The lifetime whose admission ended.
 * @param ended - The operation's unique departures.
 */
export function recordDeparture(state: EngineState, form: Form, root: OccurrenceRef, ended: Map<OccurrenceRef, SettledOutcome['departures'][number]>): void {
  if (ended.has(root)) return;
  for (const previous of listPreviousSubtree(state, root, [])) {
    const ref = toOccurrenceRef(previous);
    const id = state.idOf[ref];
    if (!ended.has(ref)) ended.set(ref, { ref, original: readLifetimeOriginal(state, form, ref, true) });
    if (state.refOf[id] === ref) state.refGen[id] = -1;
  }
}
