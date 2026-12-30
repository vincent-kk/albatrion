import { DECLARATION_ROLE_DECLARATION } from '@/schema-form/core/engine/foundations/constants/declaration';

import type { AnalysisContext } from '../../../../types/analysis';
import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import { isNullOnlyType } from '../../../../utils/allowedTypes/isNullOnlyType';
import { appliesWithin } from './appliesWithin';
import type { KindSource } from './listKindSources';

/**
 * List the sources whose nodes a piece that allows null alone belongs to, one for each shape that leads to it. Null has no input, so
 * such a piece gives the field no node of its own beside another kind of its shape, or of a shape that is there whenever its own
 * is. The field below a condition or a recursion then has the node that the same field has without them, in whatever order the
 * pieces are written. A definition that several ways bring can have another companion by each, and none by some.
 * @param context - The shapes that lead to a piece (`declarationOwners`).
 * @param source - The source to place, which allows null alone.
 * @param sources - All sources of the slot, in order.
 * @param declarations - Every contribution to the slot.
 * @returns The first such source for each shape, in the order of the shapes, undefined where the piece stands alone; only that
 *   for a shape itself.
 */
export function listNullCompanions(
  { declarationOwners }: Pick<AnalysisContext, 'declarationOwners'>,
  { declaration }: KindSource,
  sources: readonly KindSource[],
  declarations: readonly PropertyDeclaration[],
): readonly (KindSource | undefined)[] {
  if (declaration.role === DECLARATION_ROLE_DECLARATION) return [undefined];
  const listShapes = ({ id }: PropertyDeclaration) =>
    declarations.filter((shape) => declarationOwners?.get(id)?.includes(shape.id));
  const isCompanion = (source: KindSource, own: PropertyDeclaration): boolean =>
    !!source.allowed?.length &&
    !isNullOnlyType(source.allowed) &&
    listShapes(source.declaration).some(
      (shape) => own === shape || appliesWithin(shape, own),
    );
  return listShapes(declaration).map((shape) =>
    sources.find((source) => isCompanion(source, shape)),
  );
}
