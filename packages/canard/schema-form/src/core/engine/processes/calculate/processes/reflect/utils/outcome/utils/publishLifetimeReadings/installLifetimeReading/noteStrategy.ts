import type { NodeStrategy } from '../../../../../../../../../foundations/types/strategy';
import type { FieldNodeRecord, Publication } from '../../../../../../../../../structures/record';

/** Annotates the lazily created map; an argument-less `new Map()` would be `Map<any, any>`. */
type StrategyByNode<Self> = Map<Self, NodeStrategy>;

/**
 * Note how a record held its value before it turned to or from one that its children hold, so that the delivery gives the errors it keeps
 * to whoever edits them now (`republishStrategyIssues`).
 * @param delivery - The publication being assembled; gains the record, with the strategy of its first turn.
 * @param node - The record.
 * @param strategy - The strategy it leaves.
 */
export function noteStrategy<Self extends FieldNodeRecord<Self>>(
  delivery: Publication<Self>,
  node: Self,
  strategy: NodeStrategy,
): void {
  const strategies: StrategyByNode<Self> = (delivery.previousStrategies ??= new Map());
  if (!strategies.has(node)) strategies.set(node, strategy);
}
