import type { Standing } from '../../../../../../foundations/utils/ranks/standing';
import type { EdgeInput, GraphInput } from '../../../contract/types/graphInput';
import type { FieldFacts } from '../../types/compiledGraph';
import type { Graph } from '../../types/graph';
import type { TemplateUse } from '../../types/templateUse';
import { findOwner } from './findOwner';
import { readCandidates } from './readCandidates';

/** What a climb reads: of the compiled form, or of a form that is open. */
export interface RankScope<Use extends TemplateUse> {
  /** The fields of every graph. */
  readonly facts: ReadonlyMap<Graph, readonly FieldFacts[]>;
  /** Expresses a standing at the place that holds the edge. */
  readonly placeStanding: GraphInput['placeStanding'];
  /**
   * Expresses a standing below an edge a template was compiled with below the edge that has its place somewhere else, or the
   * one of a declaration a holder states for that edge (`isPlaced`); `use` is that place. Absent where every template
   * passed is met at the place it was compiled for.
   */
  readonly moveStanding?: (
    standing: Standing,
    compiled: EdgeInput,
    here: EdgeInput,
    isPlaced: boolean,
    use: Use,
  ) => Standing;
  /** Reads what holds a place in turn; undefined at the root of the form, and where the climb ends before it. */
  readonly readUse: (use: Use) => Use | undefined;
}

/**
 * Follow where a declaration stands outwards through every template that holds it. Its rank alone does not tell which input of
 * a template it extends, so the references to it are followed with the rank.
 * @param scope - Reads the way out.
 * @param from - The place of the field the declaration belongs to; undefined for the root of the form. The place of a template,
 *   with what it offers for the root, when the edge is one of the template.
 * @param edge - The edge that brought the declaration to the field.
 * @param standing - Where it stands in the coordinates of the edge's template.
 * @param isPlaced - Whether the holder stated the declaration for the field, so the rank is one of the holder already.
 * @returns Where it stands from the root of the form, or from where the climb ended.
 */
export function climbStanding<Use extends TemplateUse>(
  scope: RankScope<Use>,
  from: Use | undefined,
  edge: EdgeInput,
  standing: Standing,
  isPlaced = false,
): Standing {
  let held = edge;
  let climbed = standing;
  let isKnown = isPlaced;
  for (let use = from; use; use = scope.readUse(use)) {
    // The root of a template has edges of its own; the ones around it know those of the place.
    if (use.place) {
      const { candidates, template } = use.place;
      const here = candidates[template.owners!.indexOf(held)];
      climbed =
        scope.moveStanding?.(climbed, held, here, isKnown, use) ?? climbed;
      held = here;
    }
    // A region has the edge of the property that opens it, so nothing lies between the two.
    if (use.position === undefined) continue;
    if (!isKnown) climbed = scope.placeStanding(climbed, held, use.position);
    isKnown = false;
    held = findOwner(readCandidates(scope.facts, use), held);
  }
  return climbed;
}
