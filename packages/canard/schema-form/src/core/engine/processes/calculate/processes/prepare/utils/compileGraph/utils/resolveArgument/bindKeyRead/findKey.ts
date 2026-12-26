import { JSONPointer as $, joinPointer } from '@/schema-form/helpers/jsonPointer';

import { KEY } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../../../types/compileUnit';
import { addOccurrence } from '../../addOccurrence';

/** Annotates the lazily created `keysBelow`; an argument-less `new Map()` would be `Map<any, any>`. */
type KeysBelow = Map<number, Map<string, number[]>>;

/**
 * Find the `KEY` occurrence of an address, adding it on the first read.
 * @param unit - The unit that declares the holder; its graph may gain the occurrence.
 * @param holder - The address slot of the deepest declared field on the way.
 * @param steps - The names below the holder that no declaration offers, at least one.
 * @returns The local index of the occurrence.
 */
export function findKey(
  { graph }: CompileUnit,
  holder: number,
  steps: readonly (string | number)[],
): number {
  const below: KeysBelow = (graph.keysBelow ??= new Map());
  let byName = below.get(holder);
  if (!byName) below.set(holder, (byName = new Map()));
  const name = String(steps[0]);
  const keys = byName.get(name) ?? [];
  const pointer = joinPointer(steps.map(String));
  const known = keys.find((key) => graph.pointer[key] === pointer);
  if (known !== undefined) return known;
  const at = addOccurrence(graph, KEY, pointer, $.Root, -1, 0);
  (graph.keyAddresses ??= new Map()).set(at, { holder, steps });
  byName.set(name, [...keys, at]);
  return at;
}
