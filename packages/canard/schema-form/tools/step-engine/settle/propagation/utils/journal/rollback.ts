import { WRITE } from '../../constants/journalKinds';
import type { Form } from '../../types/form';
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
  for (let i = kinds.length - 1; i >= mark; i--) {
    replayEntry(form, i);
    if (kinds[i] !== WRITE) undoLength = form.journalAt[i];
  }
  truncateJournal(form, mark, undoLength);
  const w = length;
  if (form.changed.length) {
    const keep = form.changed.filter((id) => id < w);
    form.changed.length = 0;
    for (const id of keep) form.changed.push(id);
  }
  for (const column of [
    form.holderOp,
    form.holderEntry,
    form.gen,
    form.pos,
    form.tmpl,
    form.local,
    form.inst,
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
    form.nodes,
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
    if (column.length > w) column.length = w;
  form.heap.length = 0;
  form.appeared.length = 0;
  form.ruleTouched.length = 0;
  form.solveFlips.length = 0;
}
