import { commit } from '../../../commit';
import type { Form } from '../../../types/form';
import { enqueueReaders } from '../../../utils/queue/enqueueReaders';
import { isDeepSame } from '../../../utils/values/isDeepSame';
import { settle } from '../settle';
import { beginOperation } from '../writes/beginOperation';
import { journalWrite } from '../../../utils/journal/journalWrite';

/**
 * Replace the form context: install the context values that changed and some expression reads, then settle and
 * commit as a write. Nothing runs when every context slot already holds an equal value.
 * @param form - The mounted form; changes the context slots' stored and solved values.
 * @param context - The new context values by context name, as the caller supplied them; a name left out reads
 * `undefined`. Values compare structurally with the current ones.
 * @param manual - Whether automatic writes (formulas, defaults, injections) are held off for this operation.
 */
export function setContext(
  form: Form,
  context: Readonly<Record<string, unknown>>,
  manual = false,
) {
  // MODEL 337: "An input is a write, a change of the form context, or an updater"; a context equal at every slot is
  // no input, so nothing is evaluated (a declaration that threw keeps its report from the operation that ran it).
  if (
    form.graph.contextSlots.every(([name, slot]) =>
      isDeepSame(form.solved[slot], context[name]),
    )
  )
    return;
  beginOperation(form);
  const rev = form.revision;
  const slots = form.graph.contextSlots;
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i][1];
    const value = context[slots[i][0]];
    // MODEL 63, 203: a context value compares structurally, so an equal new context object changes nothing.
    if (isDeepSame(form.solved[slot], value)) continue;
    journalWrite(form, form.stored, slot, form.stored[slot]);
    journalWrite(form, form.solved, slot, form.solved[slot]);
    journalWrite(form, form.changedAt, slot, form.changedAt[slot]);
    form.stored[slot] = form.solved[slot] = value;
    form.changedAt[slot] = rev;
    enqueueReaders(form, slot);
  }
  form.installMark = form.journalKind.length;
  // MODEL "Automatic writes off": a context input with automatic writes off holds formulas, defaults and
  // injections, as a write does.
  form.manual = manual;
  settle(form);
  commit(form);
  form.manual = false;
}
