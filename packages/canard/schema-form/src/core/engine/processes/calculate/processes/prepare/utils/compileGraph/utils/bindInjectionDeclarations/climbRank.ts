import type {
  EdgeInput,
  GraphInput,
} from '../../../../../../structures/contract/types/graphInput';
import type { FieldFacts } from '../../../../../../structures/graph/types/compiledGraph';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { TemplateUse } from './listTemplateUses';
import { readCandidates } from './readCandidates';
import { readUse } from './readUse';

/** What a climb reads of the compiled form. */
export interface RankScope {
  /** The fields of every graph. */
  readonly facts: ReadonlyMap<Graph, readonly FieldFacts[]>;
  /** The places of every template. */
  readonly uses: ReadonlyMap<Graph, readonly TemplateUse[]>;
  /** Reads the ranks on behalf of the compilation. */
  readonly input: Pick<GraphInput, 'placeRank' | 'readRank'>;
}

/**
 * Follow a rank outwards through every template that holds it.
 * @param scope - The compiled form.
 * @param from - The place of the field the rank belongs to; undefined for the root of the form.
 * @param edge - The edge that brought the declaration to the field.
 * @param rank - The rank in the coordinates of the edge's template.
 * @returns The rank from the root of the form, or from the nearest enclosing template that stands at several places.
 */
export function climbRank(
  scope: RankScope,
  from: TemplateUse | undefined,
  edge: EdgeInput,
  rank: readonly number[],
): readonly number[] {
  let held = edge;
  let climbed = rank;
  for (let use = from; use; use = readUse(scope.uses, use.graph, use.local)) {
    // A region has the edge of the property that opens it, so nothing lies between the two.
    if (use.position === undefined) continue;
    climbed = scope.input.placeRank(climbed, held, use.position);
    held = findOwner(readCandidates(scope.facts, use), held);
  }
  return climbed;
}

/** Find the edge of an address whose children include another edge. */
function findOwner(owners: readonly EdgeInput[], edge: EdgeInput): EdgeInput {
  if (owners.length === 1) return owners[0];
  return owners.find((owner) => {
    const { properties, prefix, items } = owner.layout();
    return [properties, items, ...prefix].some((edges) =>
      edges?.includes(edge),
    );
  })!;
}
