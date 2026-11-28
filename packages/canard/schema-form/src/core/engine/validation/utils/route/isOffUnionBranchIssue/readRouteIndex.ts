import type { Blueprint } from '../../../../blueprint';
import { collectOpenRoots } from './collectOpenRoots';
import {
  type ReferenceOccurrence,
  collectReferenceChains,
} from './collectReferenceChains';
import { indexRestPositions } from './indexRestPositions';
import type { ReadingBase, RouteIndex } from './routeIndex';

/** Indexes per blueprint; a blueprint is immutable, so its index never changes. */
const indexes = new WeakMap<Blueprint, RouteIndex>();

/**
 * Read the routing index of a blueprint's authored document, building it on first use.
 * @param blueprint - Immutable analysis whose `schema` is the authored document and whose fragments are indexed by id.
 * @returns The `$ref` chains by written reference, each distinct chain once, the rest positions of every base, the open roots and the fragment parents.
 */
export const readRouteIndex = (blueprint: Blueprint): RouteIndex => {
  let index = indexes.get(blueprint);
  if (index) return index;
  const occurrences = collectReferenceChains(blueprint.schema);
  const chains = new Map<string, ReadingBase[][]>();
  const bases: ReadingBase[] = [
    { schema: blueprint.schema, pointer: '#', isRootWithoutReference: true },
  ];
  for (const occurrence of occurrences ?? []) {
    collectChainBases(occurrence, bases);
    if (occurrence.key === null) continue;
    const listed = chains.get(occurrence.key);
    if (!listed) chains.set(occurrence.key, [[...occurrence.chain]]);
    else if (!listed.some((chain) => isSameChain(chain, occurrence.chain)))
      listed.push([...occurrence.chain]);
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
    openRoots: occurrences ? collectOpenRoots(occurrences) : null,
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
 * Report whether two chains lead through the same objects, so that listing both under one
 * written reference would only repeat equal readings.
 * @param listed - A chain already listed.
 * @param chain - The chain of another occurrence of the same written reference.
 * @returns True when both hold the same sequence of canonical pointers.
 */
const isSameChain = (
  listed: readonly ReadingBase[],
  chain: readonly ReadingBase[],
) =>
  listed.length === chain.length &&
  listed.every((link, index) => link.pointer === chain[index].pointer);
