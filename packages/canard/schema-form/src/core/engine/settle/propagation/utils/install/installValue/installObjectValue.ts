import { hasOwnProperty } from '@winglet/common-utils/lib';
import { EMPTY } from '../../../constants/empty';
import { VIRTUAL } from '../../../constants/occurrenceKinds';
import type { Form } from '../../../types/form';
import { relive } from '../../presence/relive';
import { isRecord } from '../../values/isRecord';
import { readOwnKey } from '../../values/readOwnKey';
import { hasExtras } from './hasExtras';
import { hasLiveChild } from './hasLiveChild';
import { setObjectSource } from '../setObjectSource';

/**
 * Install the declared and undeclared portions of an object write (MODEL 280).
 * @param form - The working form and operation journal.
 * @param id - The target object.
 * @param value - Its incoming source.
 * @param whole - Whether to unset omitted live portions.
 * @param expanded - Whether this write opened a reserved property region.
 */
export function installObjectValue(form: Form, id: number, value: unknown, whole: boolean, expanded: boolean): void {
  const at = form.slot[id];
  const T = form.tmpl[id];
  const l = form.local[id];
  // The address slot takes the value as written; a non-object names none of the descendants (line 280).
  const record = isRecord(value) ? value : EMPTY;
  setObjectSource(form, id, value, hasExtras(form.extrasList[at], T.childByKey[l]!, record));
  const m = form.inst[id];
  for (const [name, list] of T.childByKey[l]!) {
    if (form.kind[m[list[0]]] === VIRTUAL) continue;
    const supplied = readOwnKey(record, name);
    if (supplied !== undefined || (form.graph.contractGates && hasOwnProperty(record, name)) || hasLiveChild(form, m, list))
      for (let i = 0; i < list.length; i++) {
        const child = m[list[i]];
        form.installValue[child](form, child, supplied, whole);
      }
  }
  if (expanded && form.live[id]) for (const child of T.children[l]) relive(form, m[child]);
}
