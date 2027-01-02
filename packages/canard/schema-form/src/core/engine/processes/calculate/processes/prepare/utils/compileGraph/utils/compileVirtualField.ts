import { joinPointer } from '@/schema-form/helpers/jsonPointer';
import {
  NODE_STRATEGY_BRANCH,
} from '@/schema-form/constants/fieldNodeStrategies';

import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import { VIRTUAL } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../types/compileUnit';
import { REFUSAL_VIRTUAL_GROUP } from '../../../constants/compileRefusal';
import { addOccurrence } from './addOccurrence';
import { readBindingFeature } from './readBindingFeature';
import { readStaticFlags } from './readStaticFlags';

/**
 * Bind a source-less group at a named address in the fixed layout.
 * @param unit - The graph being compiled.
 * @param edge - The group's declaration and ordered members.
 * @param parent - The group's owner in that graph.
 * @returns A refusal if this group is outside the admitted injection layout.
 */
export function compileVirtualField(
  unit: CompileUnit,
  edge: EdgeInput,
  parent: number,
): string | undefined {
  if (!unit.compilation.admission.canHoldVirtualGroups || parent < 0 || !edge.members)
    return REFUSAL_VIRTUAL_GROUP;
  const feature = readBindingFeature(unit, edge, parent, false, false);
  if (feature) return feature;
  if (
    edge.contributions.some(
      ({ default: value, derived, inject }) => value || derived || inject,
    )
  )
    return REFUSAL_VIRTUAL_GROUP;
  const { graph, drafts } = unit;
  const key = String(edge.name);
  const segments = Object.freeze([...drafts[parent].segments, key]);
  const pointer = joinPointer(segments);
  const id = addOccurrence(
    graph,
    VIRTUAL,
    pointer,
    key,
    parent,
    segments.length,
  );
  graph.children[parent].push(id);
  graph.groups[parent].push(id);
  graph.childByKey[parent]!.set(key, [id]);
  graph.members[id] = [...edge.members];
  const facets = edge.contributions;
  drafts[id] = Object.freeze({
    edge,
    selections: facets,
    facets,
    typeSources: facets,
    kinds: edge.shape.kinds,
    strategy: NODE_STRATEGY_BRANCH,
    segments,
    isRequired: false,
    flags: readStaticFlags(facets),
  });
  return undefined;
}
