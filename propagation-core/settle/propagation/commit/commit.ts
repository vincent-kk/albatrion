import { EMPTY_LIST } from '../constants/empty';
import { ARRAY, FLAG, OBJECT, VIRTUAL } from '../constants/occurrenceKinds';
import type { Form } from '../types/form';
import { buildOutput } from '../utils/readings/buildOutput';
import { readGroupValue } from '../utils/readings/readGroupValue';
import { isDeepSame } from '../utils/values/isDeepSame';
import { isSame } from '../utils/values/isSame';
import { isShallowSame } from '../utils/values/isShallowSame';
import { applyCommitRules } from './utils/applyCommitRules';
import { patchOutput } from './utils/patchOutput';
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
  // The instances this operation retired are freed now that it commits.
  const retired = form.retiredNow;
  for (let i = 0; i < retired.length; i++) {
    let free = form.freeRanges.get(retired[i][0]);
    if (free === undefined) form.freeRanges.set(retired[i][0], (free = []));
    free.push(retired[i][1]);
  }
  retired.length = 0;
  if (form.asides.length) resolveAsides(form);
  applyCommitRules(form);
  form.lastNotify = EMPTY_LIST;
  const changed = form.changed;
  if (!changed.length) return;
  const op = form.operation;
  const buckets = form.buckets;
  const count = changed.length;
  // The direct children of each rebuilt container that changed or were rebuilt: what its one-pass patch reads.
  const kids = form.commitKids;
  for (let i = 0; i < count; i++) {
    const id = changed[i];
    let up =
      form.kind[id] === OBJECT || form.kind[id] === ARRAY
        ? id
        : form.parent[id];
    if (up !== id && up >= 0)
      (kids.get(up) ?? kids.set(up, []).get(up)!).push(id);
    while (up >= 0 && form.builtAt[up] !== op) {
      form.builtAt[up] = op;
      (buckets[form.depth[up]] ??= []).push(up);
      const above = form.parent[up];
      if (above >= 0)
        (kids.get(above) ?? kids.set(above, []).get(above)!).push(up);
      up = above;
    }
  }
  const notify: number[] = [];
  for (let i = 0; i < count; i++) {
    const id = changed[i];
    if (form.kind[id] === OBJECT || form.kind[id] === ARRAY) continue;
    if (form.kind[id] === FLAG) notify.push(id);
    else if (!isSame(form.published[id], form.solved[id])) {
      // A value re-copied with equal content keeps its published object and notifies nobody.
      const v = form.solved[id];
      if (
        v !== null &&
        typeof v === 'object' &&
        isDeepSame(form.published[id], v)
      )
        form.solved[id] = form.published[id];
      else notify.push(id);
    }
  }
  for (let d = buckets.length - 1; d >= 0; d--) {
    const bucket = buckets[d];
    if (bucket === undefined) continue;
    for (let i = 0; i < bucket.length; i++) {
      const id = bucket[i];
      if (form.live[id]) {
        const list = kids.get(id);
        const patched =
          form.kind[id] === OBJECT &&
          !form.tmpl[id].produced[form.local[id]] &&
          list !== undefined
            ? patchOutput(form, id, form.solved[id], list)
            : undefined;
        if (patched !== undefined) form.solved[id] = patched;
        else {
          const out = buildOutput(form, id);
          if (!isShallowSame(out, form.solved[id])) form.solved[id] = out;
        }
        // A produced container whose output equals its published one keeps the published object.
        if (
          form.tmpl[id].produced[form.local[id]] &&
          form.solved[id] !== form.published[id] &&
          isShallowSame(form.solved[id], form.published[id])
        )
          form.solved[id] = form.published[id];
      }
      if (form.published[id] !== form.solved[id]) notify.push(id);
    }
    bucket.length = 0;
  }
  kids.clear();
  form.lastNotify = notify;
  for (let i = 0; i < notify.length; i++) {
    const id = notify[i];
    const flag = form.kind[id] === FLAG;
    // Inside a batch each member publishes; listeners wait for the outermost end.
    if (form.batchDepth > 0 && !form.batchBefore.has(id))
      form.batchBefore.set(id, form.published[id]);
    if (!flag) form.published[id] = form.solved[id];
    if (form.batchDepth > 0) continue;
    const list =
      form.listeners[
        flag ? form.inst[id][form.tmpl[id].owner[form.local[id]]] : id
      ];
    if (list) for (let j = 0; j < list.length; j++) list[j]();
  }
  // A group whose liveness changed, or one of whose members published a change, publishes its tuple.
  let groups: number[] | null = null;
  for (let i = 0; i < count; i++)
    if (form.kind[changed[i]] === VIRTUAL) (groups ??= []).push(changed[i]);
  for (let i = 0; i < notify.length; i++) {
    const id = notify[i];
    const mg = form.tmpl[id].memberGroups[form.local[id]];
    if (mg !== undefined)
      for (let k = 0; k < mg.length; k++)
        (groups ??= []).push(form.inst[id][mg[k]]);
  }
  if (groups !== null)
    for (const v of new Set(groups)) {
      const tuple = form.live[v] ? readGroupValue(form, v) : undefined;
      if (isDeepSame(tuple, form.published[v])) continue;
      form.published[v] = tuple;
      if (form.batchDepth > 0) continue;
      const list = form.listeners[v];
      if (list) for (let j = 0; j < list.length; j++) list[j]();
    }
}
