import type { Form } from '../../../types/form';
import { copyLoadData } from '../../../utils/values/copyLoadData';
import { resetSubtree } from './resetSubtree';

/**
 * Load new data into the whole form (MODEL 409 "A public form reset is a load of the data its caller supplies";
 * 404 "The original remains the supplied load data"; 411 a subtree reset at the root path loads the root slot's
 * original): the supplied data becomes the load data and the root scope loads it in one operation, as
 * `resetSubtree` does. A budget error selects its checkpoint (MODEL 345); the supplied data stays the load data
 * either way (MODEL 404).
 * @param form - The mounted form; replaces `form.loadData`.
 * @param value - The load data as the caller supplied it, copied on entry here.
 * @param manual - Whether automatic writes (formulas, defaults, injections) are held off for this load.
 */
export function load(form: Form, value: unknown, manual = false) {
  form.loadData = copyLoadData(value);
  // MODEL "Automatic writes off": the load's own override holds formulas, defaults and injections (as a write).
  form.manual = manual;
  try {
    resetSubtree(form, 0);
  } finally {
    form.manual = false;
  }
}
