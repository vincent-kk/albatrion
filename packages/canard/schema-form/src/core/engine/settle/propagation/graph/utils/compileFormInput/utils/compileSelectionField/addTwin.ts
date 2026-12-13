import type { EdgeInput } from '../../../../../../types/engineContract/formInput';
import { NT_ARRAY, NT_OBJECT } from '../../../../../constants/nodeTypes';
import { ARRAY, LEAF, OBJECT } from '../../../../../constants/occurrenceKinds';
import type { CompileUnit } from '../../../../../types/compileUnit';
import { addOccurrence } from '../addOccurrence';

/** Allocate the occurrence and its draft for one type that the selection can pick. */
export function addTwin(
  unit: CompileUnit,
  type: number,
  edge: EdgeInput,
  parent: number,
  segments: readonly string[],
  pointer: string,
  required: readonly string[] | undefined,
): number {
  const kind = type === NT_OBJECT ? OBJECT : type === NT_ARRAY ? ARRAY : LEAF;
  const id = addOccurrence(
    unit.graph,
    kind,
    pointer,
    parent < 0 ? '' : String(edge.name),
    parent,
    segments.length,
  );
  unit.graph.ntype[id] = type;
  if (parent >= 0) unit.graph.children[parent].push(id);
  unit.drafts[id] = Object.freeze({
    edge,
    selections: edge.contributions,
    facets: [],
    kinds: edge.shape.kinds,
    strategy: kind === LEAF ? 'terminal' : 'branch',
    segments: Object.freeze(segments),
    isRequired: required?.includes(String(edge.name)) === true,
    flags: Object.freeze({ visible: true, readOnly: false, disabled: false }),
  });
  return id;
}
