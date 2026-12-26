import { append } from '../append';
import { branchTypeHint } from './branchTypeHint';
import { compileFacets } from './compileFacets';
import { itemFoldKey } from './itemFoldKey';
import type { ReferenceTarget, localReferences } from './localReferences';
import { resolveReferenceChain } from './resolveReferenceChain';

/**
 * Read the kind of one authored item candidate, including its referenced shape.
 * @param candidate - Schema and authored location of the item declaration
 * @param resolve - Lookup in the item's document resource
 * @param next - Allocator supplied to the type facet decoder
 * @returns A kind group for the candidate, or absence when it has no type or shape
 */
export function readItemCandidateKind(
  candidate: ReferenceTarget,
  resolve: ReturnType<typeof localReferences>,
  next: () => number,
): string | undefined {
  for (const { schema, schemaPath } of [
    candidate,
    ...resolveReferenceChain(candidate, resolve),
  ]) {
    const { types } = compileFacets(
      branchTypeHint(schema),
      next,
      append(schemaPath, 'controls'),
    );
    if (types) return itemFoldKey(types);
    if (schema.properties !== undefined) return 'object';
    if (schema.items !== undefined || schema.prefixItems !== undefined)
      return 'array';
  }
  return undefined;
}
