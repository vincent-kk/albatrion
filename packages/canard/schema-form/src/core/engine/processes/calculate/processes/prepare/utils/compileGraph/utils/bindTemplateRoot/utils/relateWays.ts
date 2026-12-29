import type {
  PlaceOrder,
  Relation,
} from '../../../../../../../structures/graph/types/relation';
import { relateStandings } from '../../../../../../../structures/state/utils/selections/relateStandings';
import type {
  RootWay,
  TemplateOrder,
} from '../../../../../types/templatePlace';

/** The order of a unit without root declarations. */
const NO_ORDER: PlaceOrder = { groups: [], compiled: [], read: new Map() };

/**
 * Tell how two ways to the root of a template stand to each other where the enclosing template was compiled.
 * @param one - The first way.
 * @param other - The second one.
 * @param above - The order of the root declarations of the enclosing template.
 */
export const relateWays = (
  { standing: one }: RootWay,
  { standing: other }: RootWay,
  above: TemplateOrder | undefined,
): Relation =>
  relateStandings(
    one,
    other,
    above ? { ...above, read: new Map() } : NO_ORDER,
    () => undefined,
  );
