import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';
import { getOwnProperty } from '@winglet/common-utils/object';

import { EMPTY } from '../../../../../structures/state/constants/empty';
import { VIRTUAL } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../../structures/state/types/form';
import { relive } from '../../presence/relive';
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
  const template = form.template[id];
  const localIndex = form.local[id];
  // The address slot takes the value as written; a non-object names none of the descendants (line 280).
  const record = isPlainObject(value) ? value : EMPTY;
  setObjectSource(form, id, value, hasExtras(form.extrasList[at], template.childByKey[localIndex]!, record));
  const instanceMap = form.instanceMap[id];
  for (const [name, list] of template.childByKey[localIndex]!) {
    if (form.kind[instanceMap[list[0]]] === VIRTUAL) continue;
    const supplied = getOwnProperty(record, name);
    if (supplied !== undefined || (form.graph.contractGates && hasOwnProperty(record, name)) || hasLiveChild(form, instanceMap, list))
      for (let listIndex = 0; listIndex < list.length; listIndex++) {
        const child = instanceMap[list[listIndex]];
        form.installValue[child](form, child, supplied, whole);
      }
  }
  if (expanded && form.live[id]) for (const child of template.children[localIndex]) relive(form, instanceMap[child]);
}
