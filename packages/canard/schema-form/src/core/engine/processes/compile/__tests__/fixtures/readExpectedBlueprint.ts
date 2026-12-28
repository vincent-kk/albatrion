import { omitRetiredMetadata } from './omitRetiredMetadata';

/** Only a written type excludes null. These four captures infer a kind from const or enum. */
const inferredNodes = new Map([
  ['OpenAPI-3.1 type:[object,null] branch', 2],
  ['hand anyOf overlapping tag values', 2],
  ['89C-03-edge-8', 0],
  ['89C-03-edge-9', 0],
]);

/**
 * Apply the inferred-null decision to the pinned blueprint before settlement.
 * @param label - Corpus case shared by the cold and owned captures.
 * @param pinned - Historical graph, with static merges in the owned capture.
 * @returns A copy with current metadata. The input receives a retyped schema without inferred nullable.
 */
export function readExpectedBlueprint(label: string, pinned: unknown): unknown {
  const copy = omitRetiredMetadata(pinned) as {
    graph: { nodes: { isNullable: boolean }[] };
    normalized?: { effective: { schema: { nullable?: boolean } }; keys: string[] }[];
  };
  const index = inferredNodes.get(label);
  if (index === undefined) return copy;
  copy.graph.nodes[index].isNullable = true;
  const merge = copy.normalized?.[index];
  if (merge) {
    merge.effective.schema.nullable = true;
    merge.keys.push('nullable');
  }
  return copy;
}
