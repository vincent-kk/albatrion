import type { Form } from '../../../../../structures/state/types/form';
import { boundRecursiveInput } from '../../../utils/install/boundRecursiveInput';
import { formatReactionPath } from '../../../../../structures/state/utils/address/formatReactionPath';
import { copyLoadData } from '../../../../../structures/state/utils/values/copyLoadData';
import { resetSubtree } from './resetSubtree';

/**
 * Load new data into the whole form (MODEL 411 "A public form reset is a load of the data its caller supplies";
 * 407 "The original remains the supplied load data"; 411 a subtree reset at the root path loads the root slot's
 * original): the supplied data becomes the load data and the root scope loads it in one operation, as
 * `resetSubtree` does. A budget error selects its checkpoint (MODEL 345); the supplied data stays the load data
 * either way (MODEL 407).
 * @param form - The mounted form; replaces `form.loadData`.
 * @param value - The load data as the caller supplied it, copied on entry here.
 * @param manual - Whether automatic writes (formulas, defaults, injections) are held off for this load; required, so
 *   that no caller leaves its automatic-write mode out (MODEL "Automatic writes off": each input uses its own override
 *   or the form default).
 * @param context - Context supplied by this load, if any.
 */
export function load(form: Form, value: unknown, manual: boolean, context?: Readonly<Record<string, unknown>>) {
  const prefix = form.graph.hasRecursiveLayout ? boundRecursiveInput(form.graph, 0, 0, value) : { value };
  form.loadData = copyLoadData(prefix.value);
  // MODEL "Automatic writes off": the load's own override holds formulas, defaults and injections (as a write).
  form.manual = manual;
  try {
    resetSubtree(form, 0, undefined, context, prefix.refused && formatReactionPath(prefix.refused));
  } finally {
    form.manual = false;
  }
}
