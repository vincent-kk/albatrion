import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../../structures/state/types/form';
import { expandPropertyRegion } from '../expandPropertyRegion';
import { installInitialItems } from './installInitialItems';

/**
 * Install the initial portions of a container's declared children.
 * @param form - The working form.
 * @param id - The already installed container.
 * @param value - Its supplied portion or absence.
 * @param kind - Its working named or positional route.
 * @param withOriginal - Whether the children keep their supplied originals.
 * @param install - The initializer for each child.
 */
export function installInitialContents(form: Form, id: number, value: unknown, kind: number, withOriginal: boolean,
  install: (form: Form, id: number, value: unknown, withOriginal: boolean) => void): void {
  if (kind === ARRAY) {
    installInitialItems(form, id, value, withOriginal, install);
    return;
  }
  // A non-object at an object field is rejected and admits the same children as an absent source (line 110).
  const record = isPlainObject(value) ? value : undefined;
  if (form.graph.hasRecursiveLayout) expandPropertyRegion(form, id, record);
  const template = form.template[id];
  const local = form.local[id];
  const instanceMap = form.instanceMap[id];
  for (const child of template.children[local])
    install(form, instanceMap[child], record && getOwnProperty(record, template.key[child]), withOriginal);
}
