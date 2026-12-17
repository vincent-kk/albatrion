import { WRITE } from '../../constants/journalKinds';
import type { State } from '../../../../structures/state/types/state';
import { replayEntry } from './replayEntry';
import { truncateJournal } from './truncateJournal';

/**
 * Undo a failed operation: replay the journal backwards to `mark`, drop the occurrences created after `length`
 * and clear the operation's scratch lists, so the operation changes nothing.
 * @param state - The state; every journaled column is restored and every per-occurrence column is truncated.
 * @param mark - A journal length taken at the operation's start; entries past it are replayed and removed.
 * @param length - The occurrence count at that start; occurrences with ids at or above it are removed.
 */
export function rollback(state: State, mark: number, length: number) {
  const kinds = state.journalKind;
  let undoLength = state.journalUndo.length;
  for (let index = kinds.length - 1; index >= mark; index--) {
    replayEntry(state, index);
    if (kinds[index] !== WRITE) undoLength = state.journalAt[index];
  }
  truncateJournal(state, mark, undoLength);
  const initialOccurrenceCount = length;
  if (state.changed.length) {
    const keep = state.changed.filter((id) => id < initialOccurrenceCount);
    state.changed.length = 0;
    for (const id of keep) state.changed.push(id);
  }
  for (const column of [
    state.holderOp,
    state.holderEntry,
    state.gen,
    state.pos,
    state.template,
    state.local,
    state.instanceMap,
    state.rank,
    state.selectionAt,
    state.placeChild,
    state.readView,
    state.installValue,
    state.readAccepted,
    state.acceptAt,
    state.formulaAt,
    state.parent,
    state.depth,
    state.kind,
    state.slot,
    state.holder,
    state.stored,
    state.solved,
    state.published,
    state.twin,
    state.live,
    state.changedAt,
    state.queuedAt,
    state.builtAt,
    state.listedAt,
    state.forcedAt,
    state.appearedAt,
    state.markedAt,
    state.initialHeld,
    state.original,
    state.listeners,
    state.items,
    state.members,
    state.itemsAt,
    state.extReaders,
    state.watch,
    state.chain,
    state.rebindLevel,
    state.key,
    state.verifiedAt,
    state.loopRunAt,
    state.seenValue,
    state.seenLive,
    state.touchedAt,
    state.firedCount,
    state.firedOp,
    state.flipOp,
    state.baseFlipAt,
    state.wasLive,
    state.inLAt,
    state.extrasSrc,
    state.extrasList,
    state.sourceAt,
  ])
    if (column.length > initialOccurrenceCount) column.length = initialOccurrenceCount;
  state.heap.clear();
  state.appeared.length = 0;
  state.ruleTouched.length = 0;
  state.solveFlips.length = 0;
}
