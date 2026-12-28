import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../../utils/journal/journalWrite';
import type { DirtyOutputs } from '../../utils/outputs/collectDirty';
import { repairOutput } from '../../utils/outputs/repairOutput';
import { isFormerOutput } from './isFormerOutput';
import { keepOutput } from './keepOutput';
import { listTrimmedItems } from './listTrimmedItems';
import { restoreFormerTwin } from './restoreFormerTwin';
import { showsTwin } from './showsTwin';

/**
 * Rebuild the output of every container an input changed something in, deepest first, and append each one whose output
 * object differs from its published one to `notify`. The value the waves left is not relied on: nothing keeps it up to date
 * once its last reader left (`isOutputRead`), and its objects are not published. A container that ends the input as it
 * began keeps the object it published, and one that changed the object at its place where that is equal (`keepOutput`).
 * @param state - The mounted state at commit; sets `solved` and `twin` of each container and stamps `builtAt`.
 * @param dirty - The containers, each with the children that changed over the whole input.
 * @param notify - The occurrences to publish; this function appends to it.
 */
export function rebuildOutputs(
  state: State,
  dirty: DirtyOutputs,
  notify: number[],
): void {
  for (let depth = dirty.length - 1; depth >= 0; depth--)
    for (const [id, children] of dirty[depth] ?? []) {
      const isFirstRepair = !state.formerOutputs.has(id);
      const isPatched = repairOutput(state, id, children);
      state.builtAt[id] = state.operation;
      const former = state.formerOutputs.get(id)!;
      if (state.live[id]) {
        const isReplaced = state.twin[id] !== former.twin;
        if (isReplaced) restoreFormerTwin(former);
        // A patch compares each place with the one before, which is the former one unless a wave was here.
        const isUnchanged =
          isFirstRepair && isPatched !== undefined
            ? !isPatched
            : isFormerOutput(state, id, former);
        const output =
          isUnchanged && showsTwin(state, id, isReplaced ? null : children)
            ? state.published[id]
            : keepOutput(state, id, former);
        if (output !== state.solved[id]) {
          journalWrite(state, 'solved', id);
          state.solved[id] = output;
        }
      }
      if (state.published[id] === state.solved[id]) continue;
      listTrimmedItems(state, id, former, notify);
      notify.push(id);
    }
}
