import { OBJECT } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { setStored } from '../cells/setStored';
import { isRecord } from '../values/isRecord';

/**
 * Give every object ancestor of an occurrence whose stored source is not a plain object a fresh empty object
 * (also for a subtree reset, MODEL 411), so a write below it has somewhere to land. The walk stops at the first
 * non-object ancestor.
 *
 * @param form - the mounted form; sets stored sources through `setStored`.
 * @param id - the occurrence id the write installs at.
 */
export function createContainers(form: Form, id: number) {
  for (
    let up = form.parent[id];
    up >= 0 && form.kind[up] === OBJECT;
    up = form.parent[up]
  ) {
    const at = form.slot[up];
    if (isRecord(form.stored[at])) continue;
    setStored(form, at, {});
  }
}
