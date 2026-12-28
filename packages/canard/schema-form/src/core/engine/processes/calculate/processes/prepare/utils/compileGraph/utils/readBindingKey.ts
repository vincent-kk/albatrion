import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import { readBindingDeclaration } from './readBindingDeclaration';

/**
 * Identify a recursive binding without counting repeated visits to the same declaration.
 * @param candidates - All edges of this binding in layout order.
 * @returns A key that preserves candidate boundaries and the first occurrence of each contribution path.
 */
export function readBindingKey(candidates: readonly EdgeInput[]): string {
  return JSON.stringify(
    candidates.map((edge) => [
      edge.kind,
      readBindingDeclaration(edge),
      ...new Set(edge.contributions.map(({ schemaPath }) => schemaPath)),
    ]),
  );
}
