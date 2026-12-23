import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import type { ModelValue } from '@/schema-form/core/engine/processes/calculate/structures/contract/types/modelData';

import { ARRAY } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';

/**
 * Read the original portion of an occurrence's slot (MODEL line 411): the value found by its keys below the
 * nearest item root's original, or below the load data when no item root lies above. The originals are copies made
 * by `copyLoadData`, whose objects all have `Object.prototype`.
 * @param state - The state; reads `original` and `loadData`.
 * @param id - An occurrence id.
 * @param previous - Read the preceding boundary's original for a departing lifetime.
 * @returns The original value, or undefined when the bound occurrence has no original.
 */
export function readOriginal(state: FormReading, id: number, previous = false): ModelValue {
  const keys: string[] = [];
  let at = id;
  while (state.parent[at] >= 0 && state.kind[state.parent[at]] !== ARRAY) {
    keys.push(state.template[at].key[state.local[at]]);
    at = state.parent[at];
  }
  if (state.template[at].selections?.has(state.local[at])) at = state.slot[at];
  const snapshot = previous ? state.previousOriginals : undefined;
  let base = state.parent[at] < 0 ? (snapshot ? snapshot.loadData : state.loadData)
    : snapshot?.items.has(at) ? snapshot.items.get(at) : state.original[at];
  for (let index = keys.length - 1; index >= 0; index--) base = isPlainObject<Readonly<Record<string, ModelValue>>>(base) ? getOwnProperty(base, keys[index]) : undefined;
  return base;
}
