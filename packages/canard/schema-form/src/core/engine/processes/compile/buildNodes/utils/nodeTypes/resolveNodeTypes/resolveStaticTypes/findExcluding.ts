import type { Optional } from '@aileron/declare';
import type { AnalysisContext } from '../../../../../types/analysis';
import type { PropertyDeclaration, SchemaTypeName } from '../../../../../../../structures/blueprint';
import { intersectStatedTypes } from './intersectStatedTypes';

/** Find the first of declarations that exclude each other that leaves no type to those before it. */
export function findExcluding(
  context: AnalysisContext,
  excluding: readonly PropertyDeclaration[],
): PropertyDeclaration {
  let allowed: Optional<readonly SchemaTypeName[]>;
  return excluding.find((declaration) => {
    allowed = intersectStatedTypes(context, allowed, declaration);
    return allowed?.length === 0;
  })!;
}
