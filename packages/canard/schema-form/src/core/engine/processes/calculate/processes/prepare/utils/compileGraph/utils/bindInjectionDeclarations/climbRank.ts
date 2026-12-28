import type {
  EdgeInput,
  GraphInput,
} from '../../../../../../structures/contract/types/graphInput';
import type { FieldFacts } from '../../../../../../structures/graph/types/compiledGraph';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { PlacedUse, TemplateUse } from './listTemplateUses';
import { findOwner } from '../findOwner';
import { readCandidates } from './readCandidates';
import { readUse } from './readUse';

/** What a climb reads of the compiled form. */
export interface RankScope {
  /** The fields of every graph. */
  readonly facts: ReadonlyMap<Graph, readonly FieldFacts[]>;
  /** The places of every template. */
  readonly uses: ReadonlyMap<Graph, readonly PlacedUse[]>;
  /** Reads the ranks on behalf of the compilation. */
  readonly input: Pick<GraphInput, 'placeRank' | 'readRank'>;
}

/**
 * Follow a rank outwards through every template that holds it.
 * @param scope - The compiled form.
 * @param from - The place of the field the rank belongs to; undefined for the root of the form. The place of a template,
 *   with what it offers for the root, when the edge is one of the template.
 * @param edge - The edge that brought the declaration to the field.
 * @param rank - The rank in the coordinates of the edge's template.
 * @returns The rank from the root of the form, or from the nearest enclosing template whose ranks depend on the place.
 */
export function climbRank(
  scope: RankScope,
  from: TemplateUse | PlacedUse | undefined,
  edge: EdgeInput,
  rank: readonly number[],
): readonly number[] {
  let held = edge;
  let climbed = rank;
  for (let use = from; use; use = readUse(scope.uses, use.graph, use.local)) {
    // The root of a template has edges of its own; the ones around it know those of the place.
    if ('place' in use)
      held = use.place.candidates[use.place.template.owners!.indexOf(held)];
    // A region has the edge of the property that opens it, so nothing lies between the two.
    if (use.position === undefined) continue;
    climbed = scope.input.placeRank(climbed, held, use.position);
    held = findOwner(readCandidates(scope.facts, use), held);
  }
  return climbed;
}
