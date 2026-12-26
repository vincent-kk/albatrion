import type { Blueprint } from '@/schema-form/core/engine';

/**
 * Capture finite authored structure and terminal-only versus branch-capable topology.
 * @param analysis - Completed immutable blueprint, including recursive templates
 * @returns Comparable declarations, fragments, edges, expressions and dependencies
 */
export const captureBlueprintObservables = (analysis: Blueprint) => ({
  nodes: analysis.nodes.map((node) => ({
    ...node,
    strategy:
      node.strategyCapability.kind === 'terminal' ? 'terminal' : 'branch',
    childEntries: node.childEntries.map((entry) => ({
      ...entry,
      node: entry.node.id,
    })),
    item: node.item?.id,
    prefixItems: node.prefixItems?.map((item) => item.id),
  })),
  fragments: analysis.fragments,
  dependencies: Reflect.get(analysis, 'dependencies'),
  expressions: analysis.expressions.map((expression) => ({
    ...expression,
    evaluate: expression.evaluate.toString(),
  })),
});
