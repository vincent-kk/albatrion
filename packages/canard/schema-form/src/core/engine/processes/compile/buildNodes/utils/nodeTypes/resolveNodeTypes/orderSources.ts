import type { AnalysisContext } from '../../../../types/analysis';
import type {
  FragmentWay,
  PropertyDeclaration,
} from '../../../../../../structures/blueprint';
import { orderByWay } from '../../declarations/orderByWay';
import type { KindSource } from './listKindSources';

/**
 * Put the sources of a slot in the order in which they give it kinds: each at its first way that passes nothing with kinds. Its first
 * way of all can lead through a declaration with a type of its own, where it only narrows.
 * @param context - The fragments with their ways.
 * @param sources - The sources, by their first way.
 * @param declarations - Every contribution to the slot; a source can have its ways through any of them.
 * @param settled - The fragments that have kinds (`listSettled`).
 * @returns The same list where nothing has another way beside one that only narrows.
 */
export function orderSources(
  { fragments }: Pick<AnalysisContext, 'fragments'>,
  sources: readonly KindSource[],
  declarations: readonly PropertyDeclaration[],
  settled: ReadonlySet<number>,
): readonly KindSource[] {
  const isNarrowing = ({ holderId, place }: FragmentWay) =>
    // A property begins a field, so what holds it lies outside.
    place?.[0] !== 0 && settled.has(holderId);
  const ways = declarations.map(({ fragmentId }) => fragments[fragmentId].ways);
  if (!ways.some(({ length }) => length > 1) || !ways.flat().some(isNarrowing))
    return sources;
  const byDeclaration = new Map(sources.map((source) => [source.declaration, source]));
  return orderByWay(fragments, [...byDeclaration.keys()], (_, way) =>
    isNarrowing(way) ? undefined : false,
  ).map((declaration) => byDeclaration.get(declaration)!);
}
