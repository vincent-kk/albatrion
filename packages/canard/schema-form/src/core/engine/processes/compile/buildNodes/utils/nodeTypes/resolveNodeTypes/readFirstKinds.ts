import {
  CONTAINER_KIND_MASK,
  foldAllowedTypes,
} from '../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../types/analysis';
import { canHaveContainer } from './canHaveContainer';
import type { KindReader } from './createKindReader';
import { inferHiddenStructure } from './inferHiddenStructure';

/**
 * Read the kinds that the first declaration of a slot gives it. Kinds that restrict nothing (`KindReader.isImplied`) give way to the
 * structure that any declaration writes, whichever is written first.
 * @param context - Keeps what each open alternative was found to ask.
 * @param first - The first declaration that always applies.
 * @param declarations - Every contribution to the slot.
 * @param evidence - The kind reader of the slot.
 * @returns The kinds, or undefined where the first declaration has none.
 */
export function readFirstKinds(
  context: AnalysisContext,
  first: PropertyDeclaration,
  declarations: readonly PropertyDeclaration[],
  { readKinds, isImplied }: Pick<KindReader, 'readKinds' | 'isImplied'>,
): readonly SchemaTypeName[] | undefined {
  const own = readKinds(first);
  if (!own || !isImplied(first) || !canHaveContainer(declarations)) return own;
  const structure = inferHiddenStructure(context, declarations);
  // Which node a slot of both an object and a list has is not decided here, so the container of the piece keeps it.
  const others = CONTAINER_KIND_MASK & ~foldAllowedTypes(structure);
  return structure && !(foldAllowedTypes(own) & others) ? structure : own;
}
