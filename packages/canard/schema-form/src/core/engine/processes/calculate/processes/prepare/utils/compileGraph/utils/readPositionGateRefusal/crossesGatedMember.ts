import type { FieldFacts } from '../../../../../../structures/graph/types/compiledGraph';
import type { Graph, PositionAddress } from '../../../../../../structures/graph/types/graph';
import { hasGate } from './hasGate';

/**
 * Check each item template and intermediate field of a position address.
 * @param facts - Compiled declarations by graph.
 * @param address - The resolved position and named segments.
 * @returns Whether a gate can hide a template root or intermediate field.
 */
export function crossesGatedMember(facts: ReadonlyMap<Graph, readonly FieldFacts[]>, address: PositionAddress): boolean {
  return address.templates.some((template, index) => {
    const fields = facts.get(template)!;
    const path = address.steps[index];
    let field = 0;
    for (const name of path) {
      if (hasGate(fields[field])) return true;
      field = template.childByKey[field]!.get(name)![0];
    }
    return index < address.templates.length - 1 && hasGate(fields[field]);
  });
}
