import type { DeclaredWay } from '../../../../../../../structures/graph/types/graphAdmission';
import type { GateCoordinate } from '../../../../../../../structures/graph/types/selection';
import type { RootSite } from '../../../../../types/templatePlace';

/**
 * List the ways of every declaration that comes to a place in several ones. The second one that stands for such a
 * declaration (`standsFirst`) has the same ways and is left out.
 * @param sites - The root declarations of the template as the place brings them.
 * @param conditions - The bound conditions of every way, by declaration and way.
 */
export const listSeveralWays = (
  sites: readonly RootSite[],
  conditions: readonly (readonly (readonly GateCoordinate[])[])[],
): (readonly DeclaredWay[])[] =>
  sites.flatMap(({ ways, standsFirst }, site) =>
    ways.length > 1 && !standsFirst
      ? [
          ways.map(({ root, position, contributions }, way) => ({
            root,
            position,
            contributions,
            conditions: conditions[site][way],
          })),
        ]
      : [],
  );
