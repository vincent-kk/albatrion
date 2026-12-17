import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import {
  NODE_STRATEGY_BRANCH,
  NODE_STRATEGY_TERMINAL,
} from '@/schema-form/constants/fieldNodeStrategies';
import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';
import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import {
  K_ARRAY,
  K_BOOLEAN,
  K_NULL,
  K_NUMBER,
  K_OBJECT,
  K_STRING,
} from '../../../../../structures/contract/utils/kinds/kindBits';
import {
  NT_ARRAY,
  NT_BOOLEAN,
  NT_NULL,
  NT_NUMBER,
  NT_OBJECT,
  NT_STRING,
  NT_UNION,
} from '../../../../../structures/graph/constants/nodeTypes';
import { ARRAY, LEAF, OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit, PendingArray } from '../../../types/compileUnit';
import type { StaticFlags } from '../../../../../structures/graph/types/staticFlags';
import { REFUSAL_TYPE_CONFLICT } from '../../../constants/compileRefusal';
import { addOccurrence } from './addOccurrence';
import { compileFieldLayout } from './compileFieldLayout';
import { compileSelectionField } from './compileSelectionField';
import { compileVirtualField } from './compileVirtualField';
import { needsSelection } from './needsSelection';
import { readBindingDeclaration } from './readBindingDeclaration';
import { readBindingFeature } from './readBindingFeature';
import { readGatedFieldFeature } from './readGatedFieldFeature';
import { readKindBits } from './readKindBits';
import { readStaticFlags } from './readStaticFlags';
import { readStorageKind } from './readStorageKind';
import { selectFacets } from './selectFacets';
import { solveKinds } from './solveKinds';

/** The default route is fixed by the admitted container bits except where both layouts exist. */
const FIXED_ROUTES: Readonly<Partial<Record<number, number>>> = {
  0: LEAF,
  [K_OBJECT]: OBJECT,
  [K_ARRAY]: ARRAY,
};

const NODE_TYPES: Readonly<Record<number, number>> = {
  [K_STRING]: NT_STRING,
  [K_NUMBER]: NT_NUMBER,
  [K_BOOLEAN]: NT_BOOLEAN,
  [K_NULL]: NT_NULL,
  [K_OBJECT]: NT_OBJECT,
  [K_ARRAY]: NT_ARRAY,
};

/**
 * Compile the field an edge binds, and its children in layout order, into a unit's graph (MODEL 84, 86, 110-116): one
 * occurrence per field in preorder, its kinds by the type equation, its strategy by the votes of its facets, its static
 * flags and its required mark under the parent. An array field is a branch whose item and prefix templates are compiled
 * later, outermost first (`pending`); a template's root is its local occurrence 0 with the key ''. Refuses, by name,
 * the first fact outside the compiled scope.
 * @param unit - The unit being compiled; its graph and drafts grow with every compiled field.
 * @param edge - The edge that binds the field: a property, or an item or prefix edge at a template's root.
 * @param parent - The parent occurrence, -1 for the unit's root.
 * @param required - The names the parent requires; undefined for the unit's root.
 * @param pending - Collects the array fields whose templates are still to compile.
 * @param candidates - All edges of the address, in layout order.
 * @returns The short name of the first unsupported feature, or undefined when the subtree compiled.
 */
export function compileField(
  unit: CompileUnit,
  edge: EdgeInput,
  parent: number,
  required: readonly string[] | undefined,
  pending: PendingArray[],
  candidates: readonly EdgeInput[] = [edge],
): string | undefined {
  if (unit.directGates && needsSelection(unit, parent, candidates))
    return compileSelectionField(
      unit,
      candidates,
      parent,
      required,
      pending,
      compileField,
    );
  const { graph, drafts } = unit;
  if (edge.kind === NODE_TYPE_VIRTUAL) return compileVirtualField(unit, edge, parent);
  const isPropertyShell =
    parent >= 0 &&
    unit.recursiveProperties?.has(readBindingDeclaration(edge)) === true;
  const feature = readBindingFeature(unit, edge, parent, isPropertyShell);
  if (feature) return feature;
  const facets = selectFacets(edge.contributions);
  const solved = solveKinds(facets, edge.shape.kinds);
  if (solved.conflict) return REFUSAL_TYPE_CONFLICT;
  const bits = readKindBits(solved.kinds, unit.fixedInjections);
  if (typeof bits === 'string') return bits;
  const gatedFeature = unit.directGates
    ? readGatedFieldFeature(unit, edge, parent, solved.kinds)
    : undefined;
  if (gatedFeature) return gatedFeature;
  const { mask, rest } = bits;
  const kind =
    FIXED_ROUTES[rest & (K_OBJECT | K_ARRAY)] ?? readStorageKind(edge);
  const parentDraft = drafts[parent];
  const segments = parentDraft
    ? [...parentDraft.segments, String(edge.name)]
    : [];
  const pointer = segments.length
    ? $.Separator + segments.join($.Separator)
    : $.Root;
  const id = addOccurrence(
    graph,
    kind,
    pointer,
    parent < 0 && !unit.isPropertyRegion ? EMPTY_STRING : String(edge.name),
    parent,
    segments.length,
  );
  graph.byPointer.set(pointer, [id]);
  graph.ntype[id] = NODE_TYPES[rest] ?? NT_UNION;
  graph.accept[id] = kind === LEAF || unit.fixedInjections ? mask : 0;
  if (parent >= 0) {
    graph.children[parent].push(id);
    graph.childByKey[parent]!.set(String(edge.name), [id]);
  }
  const flags: StaticFlags = readStaticFlags(facets);
  drafts[id] = Object.freeze({
    edge,
    selections: edge.contributions,
    facets,
    kinds: solved.kinds,
    strategy: kind === LEAF ? NODE_STRATEGY_TERMINAL : NODE_STRATEGY_BRANCH,
    segments: Object.freeze(segments),
    isRequired: required?.includes(String(edge.name)) === true,
    flags,
  });
  return kind === LEAF
    ? undefined
    : compileFieldLayout(
        unit,
        edge,
        id,
        isPropertyShell,
        pending,
        facets,
        compileField,
      );
}
