import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import type { Blueprint } from '../../../../../structures/blueprint';
import { collectOpenRoots } from './collectOpenRoots';
import {
  type ReferenceOccurrence,
  collectReferenceChains,
} from './collectReferenceChains';
import { indexReferenceApplications } from './indexReferenceApplications';
import { indexRestPositions } from './indexRestPositions';
import type { ReadingBase, RouteIndex } from './routeIndex';

/** Indexes per blueprint; a blueprint is immutable, so its index never changes. */
const indexes = new WeakMap<Blueprint, RouteIndex>();

/**
 * Read the routing index of a blueprint's authored document, building it on first use.
 * @param blueprint - Immutable analysis whose `schema` is the authored document and whose fragments are indexed by id.
 * @returns The chain objects by written reference, each once, the rest positions of every base, the open roots and the fragment parents.
 */
export const readRouteIndex = (blueprint: Blueprint): RouteIndex => {
  let index = indexes.get(blueprint);
  if (index) return index;
  const references = collectReferenceChains(blueprint);
  const chains = new Map<string, ReadingBase[]>();
  const bases: ReadingBase[] = [
    {
      schema: blueprint.schema,
      pointer: $.Fragment,
      isRootWithoutReference: true,
    },
  ];
  for (const occurrence of references?.occurrences ?? []) {
    collectChainBases(occurrence, bases);
    if (occurrence.key === null) continue;
    const listed = chains.get(occurrence.key);
    if (listed) addChainObjects(occurrence.chain, listed);
    else chains.set(occurrence.key, [...occurrence.chain]);
  }
  const parents = new Map<number, number[]>();
  for (const fragment of blueprint.fragments)
    for (const child of fragment.children) {
      const listed = parents.get(child);
      if (listed) listed.push(fragment.id);
      else parents.set(child, [fragment.id]);
    }
  index = {
    chains,
    positions: indexRestPositions(bases),
    openRoots: references
      ? collectOpenRoots(references.occurrences, references.safetyRoots)
      : null,
    referenceApplications: references
      ? indexReferenceApplications(blueprint.fragments, references, bases)
      : new Map(),
    parents,
  };
  indexes.set(blueprint, index);
  return index;
};

/**
 * Add the chain objects of one occurrence to the bases, each canonical pointer once.
 * @param occurrence - A resolved `$ref` occurrence.
 * @param bases - Bases collected so far; extended in place.
 */
const collectChainBases = (
  occurrence: ReferenceOccurrence,
  bases: ReadingBase[],
) => {
  for (const link of occurrence.chain)
    if (
      !bases.some(
        (base) => !base.isRootWithoutReference && base.pointer === link.pointer,
      )
    )
      bases.push(link);
};

/**
 * Add the objects of another chain of the same written reference to its list, each canonical
 * pointer once, so that equal readings are not listed twice.
 * @param chain - The chain of an occurrence of the reference.
 * @param listed - Chain objects already listed under the reference; extended in place.
 */
const addChainObjects = (
  chain: readonly ReadingBase[],
  listed: ReadingBase[],
) => {
  for (const link of chain)
    if (!listed.some((object) => object.pointer === link.pointer))
      listed.push(link);
};
