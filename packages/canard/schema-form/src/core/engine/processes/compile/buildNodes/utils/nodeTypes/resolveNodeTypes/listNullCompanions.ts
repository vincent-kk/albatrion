import { DECLARATION_ROLE_DECLARATION } from '@/schema-form/core/engine/foundations/constants/declaration';

import { impliesOneOf } from '../../../../../../foundations/utils/conditions/impliesOneOf';
import type { AnalysisContext } from '../../../../types/analysis';
import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import { isNullOnlyType } from '../../../../utils/allowedTypes/isNullOnlyType';
import { listStrategyWays } from '../readStrategyCapability/listStrategyWays';
import { readStrategyGates } from '../readStrategyCapability/readStrategyGates';
import type { KindSource } from './listKindSources';
import { leadsUnsettled } from './listNullCompanions/leadsUnsettled';

/** Where a piece that allows null alone belongs on one way to it. */
interface NullHome {
  /** The shape that leads to the piece. */
  readonly shape: PropertyDeclaration;
  /** The source whose node takes the piece; absent where the piece stands alone. */
  readonly companion?: KindSource;
}

/**
 * List the sources whose nodes a piece that allows null alone belongs to, one for each way to each shape that leads to it. Null has no
 * input, so such a piece gives the field no node of its own beside another kind of its shape, or of a shape that is there whenever its
 * own is. The field below a condition or a recursion then has the node that the same field has without them, in whatever order the
 * pieces are written. A definition that several ways bring can have another companion by each, and none by some.
 * A shape that has kinds of its own, or a piece of it that has some above this one, is no such shape: the piece only narrows there.
 * @param context - The fragments, and the shapes that lead to a piece (`declarationOwners`).
 * @param source - The source to place, which allows null alone.
 * @param sources - All sources of the slot, in order.
 * @param declarations - Every contribution to the slot.
 * @returns The first such source for each way, in the order of the shapes; only itself for a shape. Behind more ways than are written out the shape is asked as a whole, for one source that is there on all of them.
 */
export function listNullCompanions(
  { declarationOwners, fragments }: Pick<AnalysisContext, 'declarationOwners' | 'fragments'>,
  { declaration }: KindSource,
  sources: readonly KindSource[],
  declarations: readonly PropertyDeclaration[],
): readonly NullHome[] {
  if (declaration.role === DECLARATION_ROLE_DECLARATION) return [{ shape: declaration }];
  const settled = new Set(
    sources.flatMap(({ declaration: each, allowed }) => (allowed?.length ? [each.fragmentId] : [])),
  );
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
  return listShapes(declaration).flatMap((shape): readonly NullHome[] => {
    if (!leadsUnsettled(fragments, declaration.fragmentId, shape.fragmentId, settled)) return [];
    // What the shape itself brings is beside the piece on every way.
    const own = candidates.find(({ shapes }) => shapes.includes(shape));
    const gates = readStrategyGates(shape.gates);
    if (!gates) return own ? [{ shape, companion: own.source }] : [];
    return (listStrategyWays(gates) ?? [gates]).map((way) => ({
      shape,
      companion: candidates.find(
        (each) => each === own || impliesOneOf(way, each.needs),
      )?.source,
    }));
  });
}
