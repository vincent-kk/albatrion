import { DECLARATION_ROLE_DECLARATION } from '@/schema-form/core/engine/foundations/constants/declaration';

import type { AnalysisContext } from '../../../../types/analysis';
import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import { isNullOnlyType } from '../../../../utils/allowedTypes/isNullOnlyType';
import { appliesWithin } from './appliesWithin';
import type { KindSource } from './listKindSources';

/**
 * Find the source whose node a piece that allows null alone belongs to. Null has no input, so such a piece gives the field no
 * node of its own beside another kind of its shape, or of a shape that is there whenever its own is. The field below a condition
 * or a recursion then has the node that the same field has without them, in whatever order the pieces are written.
 * @param context - The shapes that lead to a piece (`declarationOwners`).
 * @param source - The source to place, which allows null alone.
 * @param sources - All sources of the slot, in order.
 * @param declarations - Every contribution to the slot.
 * @returns The first such source, or undefined for a shape itself and for a piece that stands alone in one of its shapes.
 */
export function findNullCompanion(
  { declarationOwners }: Pick<AnalysisContext, 'declarationOwners'>,
  { declaration }: KindSource,
  sources: readonly KindSource[],
  declarations: readonly PropertyDeclaration[],
): KindSource | undefined {
  if (declaration.role === DECLARATION_ROLE_DECLARATION) return undefined;
  const listShapes = ({ id }: PropertyDeclaration) =>
    declarations.filter((shape) => declarationOwners?.get(id)?.includes(shape.id));
  const isCompanion = (source: KindSource, own: PropertyDeclaration): boolean =>
    !!source.allowed?.length &&
    !isNullOnlyType(source.allowed) &&
    listShapes(source.declaration).some(
      (shape) => own === shape || appliesWithin(shape, own),
    );
  const own = listShapes(declaration);
  const companions = own.map((shape) =>
    sources.find((source) => isCompanion(source, shape)),
  );
  // By a way without one the piece stands alone, whatever stands beside it by another.
  return companions.includes(undefined) ? undefined : companions[0];
}
