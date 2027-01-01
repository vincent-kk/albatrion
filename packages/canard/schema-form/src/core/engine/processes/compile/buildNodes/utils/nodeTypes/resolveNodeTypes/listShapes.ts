import { DECLARATION_ROLE_DECLARATION } from '@/schema-form/core/engine/foundations/constants/declaration';

import type { AnalysisContext } from '../../../../types/analysis';
import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import { leadsUnsettled } from './listNullCompanions/leadsUnsettled';

/**
 * List the shapes of a slot that a source gives its kinds: itself for a shape, and for a piece the shapes with a way to it that
 * passes nothing with kinds (`leadsUnsettled`). A definition that several shapes bring can narrow one of them and give another one
 * its kinds.
 * @param context - The fragments, and the shapes that lead to a piece (`declarationOwners`).
 * @param declaration - The declaration of the source.
 * @param declarations - Every contribution to the slot.
 * @param settled - The fragments that have kinds (`listSettled`).
 */
export function listShapes(
  { declarationOwners, fragments }: Pick<AnalysisContext, 'declarationOwners' | 'fragments'>,
  declaration: PropertyDeclaration,
  declarations: readonly PropertyDeclaration[],
  settled: ReadonlySet<number>,
): readonly PropertyDeclaration[] {
  if (declaration.role === DECLARATION_ROLE_DECLARATION) return [declaration];
  const owners = declarationOwners?.get(declaration.id);
  return declarations.filter(
    ({ id, fragmentId }) =>
      owners?.includes(id) &&
      leadsUnsettled(fragments, declaration.fragmentId, fragmentId, settled),
  );
}
