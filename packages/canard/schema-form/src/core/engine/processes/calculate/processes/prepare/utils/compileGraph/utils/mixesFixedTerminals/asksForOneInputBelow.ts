import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import { asksForOneInput } from '../isFixedTerminal/asksForOneInput';
import { mayHoldChildren } from '../readAdmissionFeatures/mayHoldChildren';
import { readScanKey } from '../readAdmissionFeatures/readScanKey';

/**
 * Look for a declaration that asks for one input (`options.terminal`), at some edges or anywhere below them.
 * @param edges - The edges to start at.
 * @returns Whether there is one. A definition that comes back in itself is looked through once for each way it is laid out
 *   (`readScanKey`); without a reference no edge comes back, so no key is built for it.
 */
export function asksForOneInputBelow(edges: readonly EdgeInput[]): boolean {
  const met = new Set<string>();
  const places = edges.map((edge) => ({ edge, isReferenced: false }));
  for (const { edge, isReferenced: isBelowReference } of places) {
    if (asksForOneInput(edge)) return true;
    if (!mayHoldChildren(edge)) continue;
    const isReferenced = isBelowReference || edge.holder !== undefined;
    if (isReferenced) {
      const key = readScanKey(edge);
      if (met.has(key)) continue;
      met.add(key);
    }
    const { properties, prefix, items } = edge.layout();
    for (const child of [...properties, ...prefix.flat(), ...(items ?? [])])
      places.push({ edge: child, isReferenced });
  }
  return false;
}
