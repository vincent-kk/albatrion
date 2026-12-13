import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import type { EdgeInput } from '../../../../../types/engineContract/formInput';
import { VIRTUAL } from '../../../../constants/occurrenceKinds';
import type { CompileUnit } from '../../../../types/compileUnit';
import { addOccurrence } from './addOccurrence';
import { readBindingFeature } from './readBindingFeature';
import { readStaticFlags } from './readStaticFlags';

/**
 * Bind a source-less group at a named address in the fixed layout (MODEL 176).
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
  if (!unit.fixedInjections || parent < 0 || !edge.members)
    return 'virtualGroup';
  const feature = readBindingFeature(unit, edge, parent, false);
  if (feature) return feature;
  if (
    edge.contributions.some(
      ({ default: value, derived, injectTo }) => value || derived || injectTo,
    )
  )
    return 'virtualGroup';
  const { g, drafts } = unit;
  const key = String(edge.name);
  const segments = Object.freeze([...drafts[parent].segments, key]);
  const pointer = $.Separator + segments.join($.Separator);
  const id = addOccurrence(g, VIRTUAL, pointer, key, parent, segments.length);
  g.children[parent].push(id);
  g.groups[parent].push(id);
  g.childByKey[parent]!.set(key, [id]);
  g.byPointer.set(pointer, [id]);
  g.members[id] = [...edge.members];
  const facets = edge.contributions;
  drafts[id] = Object.freeze({
    edge,
    selections: facets,
    facets,
    kinds: edge.shape.kinds,
    strategy: 'branch',
    segments,
    isRequired: false,
    flags: readStaticFlags(facets),
  });
  return undefined;
}
