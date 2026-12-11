import { ASIDE, SOURCE, UNDO } from '../../constants/journalMarkers';
import type { Form } from '../../types/form';
import { undoEntry } from './undoEntry';

/**
 * Undo a failed operation: replay the journal backwards to `mark`, drop the occurrences created after `length`
 * and clear the operation's scratch lists, so the operation changes nothing.
 * @param form - The form; every journaled column is restored and every per-occurrence column is truncated.
 * @param mark - A journal length taken at the operation's start; entries past it are replayed and removed.
 * @param length - The occurrence count at that start; occurrences with ids at or above it are removed.
 */
export function rollback(form: Form, mark: number, length: number) {
  const j = form.journal;
  for (let i = j.length - 3; i >= mark; i -= 3) {
    if (j[i] === UNDO || j[i] === SOURCE || j[i] === ASIDE)
      (j[i + 1] as () => void)();
    else undoEntry(form, j[i] as unknown[], j[i + 1] as number, j[i + 2]);
  }
  j.length = mark;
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
    form.parent,
    form.depth,
    form.kind,
    form.slot,
    form.holder,
    form.stored,
    form.solved,
    form.published,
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
    form.extReaders,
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
