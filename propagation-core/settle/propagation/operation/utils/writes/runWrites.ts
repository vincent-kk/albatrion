import { commit } from '../../../commit';
import { LEAF } from '../../../constants/occurrenceKinds';
import type { Form } from '../../../types/form';
import { markChanged } from '../../../utils/cells/markChanged';
import { setStored } from '../../../utils/cells/setStored';
import { createContainers } from '../../../utils/install/createContainers';
import { installAt } from '../../../utils/install/installAt';
import { copyValue } from '../../../utils/values/copyValue';
import { isRecord } from '../../../utils/values/isRecord';
import { settle } from '../settle';
import { beginOperation } from './beginOperation';
import { setOwnKey } from '../../../utils/values/setOwnKey';

/**
 * Run ordered writes (of a group write or a merge) as one operation that is settled and committed; nothing happens
 * when `writes` is empty, that is when every write was dropped.
 * @param form - The mounted form; its journal, error and change lists are reset for the operation.
 * @param writes - Entries `[target, value, extraKey?]` in write order; `target` is an occurrence, `value` is already
 * copied on entry. With `extraKey`, `value` overlays that one undeclared key of the target object's stored source
 * (`undefined` removes it); without it, `value` is installed at `target`.
 * @param manual - Whether automatic writes (formulas, defaults, injections) are held off for this operation.
 */
export function runWrites(
  form: Form,
  writes: [number, unknown, string?][],
  manual: boolean,
) {
  if (writes.length === 0) return;
  beginOperation(form);
  form.manual = manual;
  for (const [target, v, extraKey] of writes) {
    if (extraKey === undefined) {
      installAt(form, target, v, form.kind[target] !== LEAF);
      continue;
    }
    // MODEL 278: overlay one undeclared key of the object's stored source; `undefined` removes it.
    createContainers(form, target);
    const at = form.slot[target];
    const stored = form.stored[at];
    const next: Record<string, unknown> = isRecord(stored) ? { ...stored } : {};
    if (v === undefined) delete next[extraKey];
    else setOwnKey(next, extraKey, copyValue(v));
    setStored(form, at, next);
    if (form.live[target]) markChanged(form, target);
  }
  form.installMark = form.journalKind.length;
  settle(form);
  commit(form);
  form.manual = false;
}
