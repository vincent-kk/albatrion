import type { State } from '../../../../../structures/state/types/state';
import { isDeepSame } from '../../../../../structures/state/utils/values/isDeepSame';
import { commit } from '../../../commit';
import { settleWaves } from '../../../wave';
import { beginOperation } from '../writes/beginOperation';
import { installContext } from './installContext';

/**
 * Replace the form context: install the context values that changed and some expression reads, then settle and
 * commit as a write. Nothing runs when every context slot already holds an equal value.
 * @param state - The mounted state; changes the context slots' stored and solved values.
 * @param context - The new context values by context name, as the caller supplied them; a name left out reads
 * `undefined`. Values compare structurally with the current ones.
 */
export function setContext(
  state: State,
  context: Readonly<Record<string, unknown>>,
) {
  // A context equal at every slot is no input, so nothing is evaluated (a declaration that threw keeps its report from the operation that ran it).
  if (
    state.graph.contextSlots.every(([name, slot]) =>
      isDeepSame(state.solved[slot], context[name]),
    )
  )
    return;
  beginOperation(state);
  installContext(state, context);
  settleWaves(state);
  commit(state);
}
