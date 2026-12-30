import { DECLARATION_ROLE_DECLARATION } from '@/schema-form/core/engine/foundations/constants/declaration';

import { impliesOneOf } from '../../../../../../foundations/utils/conditions/impliesOneOf';
import type { AnalysisContext } from '../../../../types/analysis';
import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import { isNullOnlyType } from '../../../../utils/allowedTypes/isNullOnlyType';
import { listStrategyWays } from '../readStrategyCapability/listStrategyWays';
import { readStrategyGates } from '../readStrategyCapability/readStrategyGates';
import type { KindSource } from './listKindSources';

/**
 * List the sources whose nodes a piece that allows null alone belongs to, one for each way to each shape that leads to it. Null has no
 * input, so such a piece gives the field no node of its own beside another kind of its shape, or of a shape that is there whenever its
 * own is. The field below a condition or a recursion then has the node that the same field has without them, in whatever order the
 * pieces are written. A definition that several ways bring can have another companion by each, and none by some.
 * @param context - The shapes that lead to a piece (`declarationOwners`).
 * @param source - The source to place, which allows null alone.
 * @param sources - All sources of the slot, in order.
 * @param declarations - Every contribution to the slot.
 * @returns The first such source for each way, in the order of the shapes, undefined where the piece stands alone; only that for a
 *   shape itself. Behind more ways than are written out the shape is asked as a whole, for one source that is there on all of them.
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
  const candidates = sources
    .filter(({ allowed }) => allowed?.length && !isNullOnlyType(allowed))
    .map((source) => {
      const shapes = listShapes(source.declaration);
      return {
        source,
        shapes,
        needs: shapes.flatMap(({ gates }) => readStrategyGates(gates) ?? []),
      };
    });
  return listShapes(declaration).flatMap((shape) => {
    // What the shape itself brings is beside the piece on every way.
    const own = candidates.find(({ shapes }) => shapes.includes(shape));
    const gates = readStrategyGates(shape.gates);
    if (!gates) return own ? [own.source] : [];
    return (listStrategyWays(gates) ?? [gates]).map(
      (way) =>
        candidates.find(
          (each) => each === own || impliesOneOf(way, each.needs),
        )?.source,
    );
  });
}
