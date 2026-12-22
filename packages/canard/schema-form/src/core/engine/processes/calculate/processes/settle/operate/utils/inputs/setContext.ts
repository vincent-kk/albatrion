import { commit } from '../../../commit';
import type { State } from '../../../../../structures/state/types/state';
import { isDeepSame } from '../../../../../structures/state/utils/values/isDeepSame';
import { installContext } from './installContext';
import { settle } from '../settle';
import { beginOperation } from '../writes/beginOperation';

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
  // MODEL 337: "An input is a write, a change of the form context, or an updater"; a context equal at every slot is
  // no input, so nothing is evaluated (a declaration that threw keeps its report from the operation that ran it).
  if (
    state.graph.contextSlots.every(([name, slot]) =>
      isDeepSame(state.solved[slot], context[name]),
    )
  )
    return;
  beginOperation(state);
  installContext(state, context);
  state.installMark = state.journalKind.length;
  settle(state);
  commit(state);
}
