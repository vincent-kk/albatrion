import { hasHandlers } from '../../../../structures/graph/utils/hasHandlers';
import type { FormerOutput } from '../../../../structures/state/types/formerOutput';
import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../../utils/journal/journalWrite';
import type { DirtyOutputs } from '../../utils/outputs/collectDirty';
import { isOutputRead } from '../../utils/outputs/isOutputRead';
import { isSameTwin } from '../../utils/outputs/isSameTwin';
import { repairOutput } from '../../utils/outputs/repairOutput';
import { keepOutput } from './keepOutput';
import { listTrimmedItems } from './listTrimmedItems';
import { showsTwin } from './showsTwin';

/**
 * Publish the output of every container an input changed something in, deepest first, and append each one whose output
 * object is another one to `notify`. A container that ends the input as it began keeps the object it published, and one that
 * changed the object at its place where that is equal (`keepOutput`). Rules and handlers go on reading the output the waves
 * left them. A container none of them reads has one output for both.
 * @param state - The mounted state at commit, whose leaves are published; journals `published` and `solved`, sets `twin` and
 *   `twinEnd` and stamps `builtAt`.
 * @param dirty - The containers, each with the children that changed over the whole input.
 * @param notify - The occurrences to publish; this function appends to it.
 */
export function rebuildOutputs(
  state: State,
  dirty: DirtyOutputs,
  notify: number[],
): void {
  const read = new Map<number, boolean>();
  for (let depth = dirty.length - 1; depth >= 0; depth--)
    for (const [id, children] of dirty[depth] ?? []) {
      const former: FormerOutput = {
        twin: state.twin[id],
        places: undefined,
        end: state.twinEnd[id],
      };
      const isPatched = repairOutput(state, id, children, 'twin', former);
      state.builtAt[id] = state.operation;
      const isKept =
        isPatched === undefined
          ? isFormer(state, id, former) && showsTwin(state, id, null)
          : !isPatched && showsTwin(state, id, children);
      const output = isKept
        ? state.published[id]
        : state.live[id]
          ? keepOutput(state, id, former)
          : undefined;
      // Most containers have no reader; one without its own copy needs no question.
      const hasReaders =
        state.solvedTwin[id] !== null &&
        (hasHandlers(state.graph) || isOutputRead(state, id, read));
      if (!hasReaders) {
        state.solvedTwin[id] = null;
        if (state.solved[id] !== output) {
          journalWrite(state, 'solved', id);
          state.solved[id] = output;
        }
      }
      if (state.published[id] === output) continue;
      listTrimmedItems(state, id, output, former, notify);
      notify.push(id);
      state.replacedOutputs.set(id, state.published[id]);
      journalWrite(state, 'published', id);
      state.published[id] = output;
    }
}
/** Tell whether a twin made anew shows what the one before did. */
function isFormer(state: State, id: number, { twin }: FormerOutput): boolean {
  const now = state.twin[id];
  return (
    twin !== null && now !== null && isSameTwin(state, id, twin, now, 'twin')
  );
}
