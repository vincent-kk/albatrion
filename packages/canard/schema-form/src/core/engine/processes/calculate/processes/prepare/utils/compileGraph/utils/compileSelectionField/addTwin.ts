import {
  NODE_STRATEGY_BRANCH,
  NODE_STRATEGY_TERMINAL,
} from '@/schema-form/constants/fieldNodeStrategies';

import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import { NT_ARRAY, NT_OBJECT } from '../../../../../../structures/graph/constants/nodeTypes';
import { ARRAY, LEAF, OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../../types/compileUnit';
import { addOccurrence } from '../addOccurrence';

/** Allocate the occurrence and its draft for one type that the selection can pick; one input edits a container whole if `isTerminal`. */
export function addTwin(
  unit: CompileUnit,
  type: number,
  edge: EdgeInput,
  parent: number,
  segments: readonly string[],
  pointer: string,
  required: readonly string[] | undefined,
  isTerminal: boolean,
): number {
  const kind = isTerminal
    ? LEAF
    : type === NT_OBJECT
      ? OBJECT
      : type === NT_ARRAY
        ? ARRAY
        : LEAF;
  const id = addOccurrence(
    unit.graph,
    kind,
    pointer,
    parent < 0 ? EMPTY_STRING : String(edge.name),
    parent,
    segments.length,
  );
  unit.graph.ntype[id] = type;
  if (parent >= 0) unit.graph.children[parent].push(id);
  unit.drafts[id] = Object.freeze({
    edge,
    selections: edge.contributions,
    facets: [],
    typeSources: [],
    kinds: edge.shape.kinds,
    strategy: kind === LEAF ? NODE_STRATEGY_TERMINAL : NODE_STRATEGY_BRANCH,
    segments: Object.freeze(segments),
    isRequired: required?.includes(String(edge.name)) === true,
    flags: Object.freeze({ visible: true, readOnly: false, disabled: false }),
  });
  return id;
}
