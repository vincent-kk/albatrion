import { WRITE } from '../../constants/journalKinds';
import type { Form } from '../../../../structures/state/types/form';
import { replayEntry } from './replayEntry';
import { truncateJournal } from './truncateJournal';

/**
 * Undo a failed operation: replay the journal backwards to `mark`, drop the occurrences created after `length`
 * and clear the operation's scratch lists, so the operation changes nothing.
 * @param form - The form; every journaled column is restored and every per-occurrence column is truncated.
 * @param mark - A journal length taken at the operation's start; entries past it are replayed and removed.
 * @param length - The occurrence count at that start; occurrences with ids at or above it are removed.
 */
export function rollback(form: Form, mark: number, length: number) {
  const kinds = form.journalKind;
  let undoLength = form.journalUndo.length;
  for (let index = kinds.length - 1; index >= mark; index--) {
    replayEntry(form, index);
    if (kinds[index] !== WRITE) undoLength = form.journalAt[index];
  }
  truncateJournal(form, mark, undoLength);
  const initialOccurrenceCount = length;
  if (form.changed.length) {
    const keep = form.changed.filter((id) => id < initialOccurrenceCount);
    form.changed.length = 0;
    for (const id of keep) form.changed.push(id);
  }
  for (const column of [
    form.holderOp,
    form.holderEntry,
    form.gen,
    form.pos,
    form.template,
    form.local,
    form.instanceMap,
    form.rank,
    form.selectionAt,
    form.placeChild,
    form.readView,
    form.installValue,
    form.readAccepted,
    form.acceptAt,
    form.formulaAt,
    form.parent,
    form.depth,
    form.kind,
    form.slot,
    form.holder,
    form.stored,
    form.solved,
    form.published,
    form.twin,
    form.live,
    form.changedAt,
    form.queuedAt,
    form.builtAt,
    form.listedAt,
    form.forcedAt,
    form.appearedAt,
    form.markedAt,
    form.initialHeld,
    form.original,
    form.listeners,
    form.items,
    form.members,
    form.itemsAt,
    form.extReaders,
    form.watch,
    form.chain,
    form.rebindLevel,
    form.key,
    form.verifiedAt,
    form.loopRunAt,
    form.seenValue,
    form.seenLive,
    form.touchedAt,
    form.firedCount,
    form.firedOp,
    form.flipOp,
    form.baseFlipAt,
    form.wasLive,
    form.inLAt,
    form.extrasSrc,
    form.extrasList,
    form.sourceAt,
  ])
    if (column.length > initialOccurrenceCount) column.length = initialOccurrenceCount;
  form.heap.clear();
  form.appeared.length = 0;
  form.ruleTouched.length = 0;
  form.solveFlips.length = 0;
}
