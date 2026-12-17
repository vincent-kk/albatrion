import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import type { ModelValue } from '@/schema-form/core/engine/processes/calculate/structures/contract/types/modelData';

import { ARRAY } from '../../../graph/constants/occurrenceKinds';
import type { Form } from '../../types/form';

/**
 * Read the original portion of an occurrence's slot (MODEL line 411): the value found by its keys below the
 * nearest item root's original, or below the load data when no item root lies above. The originals are copies made
 * by `copyLoadData`, whose objects all have `Object.prototype`.
 * @param form - The form; reads `original` and `loadData`.
 * @param id - An occurrence id.
 * @param previous - Read the preceding boundary's original for a departing lifetime.
 * @returns The original value, or undefined when the bound occurrence has no original.
 */
export function readOriginal(form: Form, id: number, previous = false): ModelValue {
  const keys: string[] = [];
  let at = id;
  while (form.parent[at] >= 0 && form.kind[form.parent[at]] !== ARRAY) {
    keys.push(form.template[at].key[form.local[at]]);
    at = form.parent[at];
  }
  if (form.template[at].selections?.has(form.local[at])) at = form.slot[at];
  const snapshot = previous ? form.previousOriginals : undefined;
  let base = form.parent[at] < 0 ? (snapshot ? snapshot.loadData : form.loadData)
    : snapshot?.items.has(at) ? snapshot.items.get(at) : form.original[at];
  for (let index = keys.length - 1; index >= 0; index--) base = isPlainObject<Readonly<Record<string, ModelValue>>>(base) ? getOwnProperty(base, keys[index]) : undefined;
  return base;
}
