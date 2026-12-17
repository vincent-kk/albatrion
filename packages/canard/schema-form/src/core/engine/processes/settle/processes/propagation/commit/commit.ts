import { EMPTY_LIST } from '../../../structures/state/constants/empty';
import { LEAF } from '../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../structures/state/types/form';
import { readEmptyItemPlaceholder } from '../../../structures/state/utils/readings/readEmptyItemPlaceholder';
import { setStored } from '../utils/cells/setStored';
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
 * @param form - The mounted form after `settle`. Reads `changed`, `asides`, `flipped` and `retiredNow`; changes
 * `solved`, `published`, `freeRanges`, `lastNotify`; clears the per-operation lists it
 * consumes (`retiredNow`, `asides`, `flipped`).
 * @param loadScope - The root of an initialized subtree, or -1 for an ordinary operation.
 */
export function commit(form: Form, loadScope = -1) {
  if (!form.graph.contractGates && !form.firstSolveCheckpoint) freeRetired(form);
  if (form.asides.length) resolveAsides(form);
  applyCommitRules(form, loadScope);
  // An admitted empty scalar position retains its null source if it later departs.
  if (form.graph.contractGates && !form.diagnostic) {
    for (const changed of [form.sourceTouched, form.committedFlips ?? EMPTY_LIST])
      for (const id of changed) {
        const slot = form.slot[id];
        if (form.pos[slot] < 0 || form.stored[slot] !== undefined || !form.live[id] || form.kind[id] !== LEAF) continue;
        const placeholder = readEmptyItemPlaceholder(form, id);
        if (placeholder !== undefined) setStored(form, slot, placeholder);
      }
  }
  if (form.graph.contractGates) freeRetired(form);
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
