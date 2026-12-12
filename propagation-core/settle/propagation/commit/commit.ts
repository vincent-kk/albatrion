import { EMPTY_LIST } from '../constants/empty';
import type { Form } from '../types/form';
import { applyCommitRules } from './utils/applyCommitRules';
import { freeRetired } from './utils/freeRetired';
import { listChangedLeaves } from './utils/listChangedLeaves';
import { listRebuilds } from './utils/listRebuilds';
import { publishGroups } from './utils/publishGroups';
import { publishNotices } from './utils/publishNotices';
import { rebuildOutputs } from './utils/rebuildOutputs';
import { resolveAsides } from './utils/resolveAsides';

/**
 * Commit the operation that has just settled: free the instances it retired, resolve set-aside subtrees, apply the
 * commit rules, rebuild the output of every live ancestor of a changed occurrence (deepest first, keeping an equal
 * output's published object), publish the new values and call the listeners of the nodes whose published value changed.
 * Inside a batch the values are still published but the listeners wait for the outermost batch end (`runBatch`).
 * @param form - The mounted form after `settle`. Reads `changed`, `asides`, `flipped` and `retiredNow`; changes
 * `solved`, `published`, `freeRanges`, `lastNotify` and, in a batch, `batchBefore`; clears the per-operation lists it
 * consumes (`retiredNow`, `asides`, `flipped`).
 */
export function commit(form: Form) {
  freeRetired(form);
  if (form.asides.length) resolveAsides(form);
  applyCommitRules(form);
  form.lastNotify = EMPTY_LIST;
  const changed = form.changed;
  if (!changed.length) return;
  const count = changed.length;
  listRebuilds(form, changed, count, form.operation);
  const notify = listChangedLeaves(form, changed, count);
  rebuildOutputs(form, notify);
  form.lastNotify = notify;
  publishNotices(form, notify);
  publishGroups(form, changed, count, notify);
}
