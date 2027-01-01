import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../types/analysis';

/**
 * Tell whether a declaration belongs to one shape: whether that shape leads to it.
 * @param declaration - The declaration that votes.
 * @param shape - The shape.
 * @param owners - The declarations of the field that lead to each one (`AnalysisContext.declarationOwners`).
 */
export const isPartOf = (
  { id }: PropertyDeclaration,
  shape: PropertyDeclaration,
  owners: AnalysisContext['declarationOwners'],
): boolean => owners?.get(id)?.includes(shape.id) === true;
