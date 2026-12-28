import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import { readBindingDeclaration } from './readBindingDeclaration';

/**
 * Identify a recursive binding without counting repeated visits to the same declaration.
 * @param candidates - All edges of this binding in layout order.
 * @returns A key that preserves candidate boundaries and the first occurrence of each contribution path.
 */
export function readBindingKey(candidates: readonly EdgeInput[]): string {
  const bindings: string[][] = [];
  for (const edge of candidates) {
    const paths = new Set<string>();
    for (const contribution of edge.contributions) paths.add(contribution.schemaPath);
    bindings.push([edge.kind, readBindingDeclaration(edge), ...paths]);
  }
  return JSON.stringify(bindings);
}
