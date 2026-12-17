import { commit } from '../../../commit';
import type { Form } from '../../../../../structures/state/types/form';
import { isDeepSame } from '../../../../../structures/state/utils/values/isDeepSame';
import { installContext } from './installContext';
import { settle } from '../settle';
import { beginOperation } from '../writes/beginOperation';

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
  installContext(form, context);
  form.installMark = form.journalKind.length;
  // MODEL "Automatic writes off": a context input with automatic writes off holds formulas, defaults and
  // injections, as a write does.
  form.manual = manual;
  settle(form);
  commit(form);
  form.manual = false;
}
