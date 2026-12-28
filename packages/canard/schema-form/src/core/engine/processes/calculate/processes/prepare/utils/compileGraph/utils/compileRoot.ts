import { SCHEMA_TYPE_ARRAY } from '@/schema-form/constants/jsonSchemaTypes';
import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import type { GraphInput } from '../../../../../structures/contract/types/graphInput';
import { CONTEXT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type {
  CompiledGraph,
  FieldFacts,
} from '../../../../../structures/graph/types/compiledGraph';
import type { Graph } from '../../../../../structures/graph/types/graph';
import {
  REFUSAL_CONTROLS_INJECT,
  REFUSAL_VIRTUAL_GROUP,
} from '../../../constants/compileRefusal';
import type { Admission, CompileUnit, PendingArray } from '../../../types/compileUnit';
import { finalize } from '../../finalize';
import { addOccurrence } from './addOccurrence';
import { bindInjectionDeclarations } from './bindInjectionDeclarations';
import { bindSourceRoutes } from './bindSourceRoutes';
import { compileField } from './compileField';
import { bindCoordinates } from './compileRoot/bindCoordinates';
import { bindUnitRules } from './compileRoot/bindUnitRules';
import { finalizeBindings } from './compileSelectionField/finalizeBindings';
import { compileTemplates } from './compileTemplates';
import { createGraph } from './createGraph';
import { markArraysBelow } from './markArraysBelow';

/**
 * Compile the whole root and its templates with a single set of admission rules.
 * @param input - The contract describing the static root.
 * @param admission - Exceptions and recursive edges for a second pass.
 * @returns The compiled graph or the first unsupported feature.
 */
export function compileRoot(
  input: GraphInput,
  admission?: Admission,
): CompiledGraph | string {
  const directGates = admission?.hasGate ?? false;
  const ungatedReferences = admission?.hasReference && !directGates;
  const root: CompileUnit = {
    directGates,
    ungatedReferences,
    compareContributions: input.compareContributions,
    graph: createGraph(),
    drafts: [],
    parent: null,
    array: -1,
    sites: new Map(),
    holders: [],
    compilation: {
      admission,
      sourceLimits: ungatedReferences && !admission.recursiveProperties ? {} : undefined,
      get root() {
        return root;
      },
      cellsByAddress: new Map(),
    },
  };
  const units = [root];
  const pending: PendingArray[] = [];
  let feature = compileField(root, input.root, -1, undefined, pending);
  for (
    let pendingIndex = 0;
    feature === undefined && pendingIndex < pending.length;
    pendingIndex++
  )
    feature = compileTemplates(pending[pendingIndex], units, pending);
  if (feature !== undefined) return feature;
  const contextSlot = addOccurrence(
    root.graph,
    CONTEXT,
    $.Root,
    $.Context,
    -1,
    0,
  );
  root.graph.contextSlots.push([$.Context, contextSlot]);
  const facts = new Map<Graph, readonly FieldFacts[]>();
  const arraysBelow = new Map<Graph, readonly boolean[]>();
  for (const unit of units) {
    const bound = bindUnitRules(unit, contextSlot);
    if (typeof bound === 'string') return bound;
    facts.set(unit.graph, bound);
    arraysBelow.set(unit.graph, markArraysBelow(unit.graph, bound.length));
  }
  finalizeBindings(units);
  for (const unit of units) {
    if (unit.isRecursive || unit.isPropertyRegion || unit.parent?.inRecursiveRegion)
      unit.inRecursiveRegion = true;
    const refusal = bindSourceRoutes(unit);
    if (refusal) return refusal;
  }
  finalize(root.graph);
  root.graph.contractGates = directGates;
  if (
    admission?.hasInjection &&
    !bindInjectionDeclarations(root.graph, facts, (left, right) =>
      input.compareContributions(left, right),
    )
  )
    return REFUSAL_CONTROLS_INJECT;
  const limits = root.compilation.sourceLimits;
  if (limits && (limits.hasContainerDefault || limits.hasKeyRead || limits.hasCombinedFlags)) {
    if (limits.hasMixedRows) return SCHEMA_TYPE_ARRAY;
    if (limits.hasVirtualGroup) return REFUSAL_VIRTUAL_GROUP;
  }
  bindCoordinates(root.graph, [...facts.keys()], directGates);
  return {
    graph: root.graph,
    fields: facts.get(root.graph)!,
    facts,
    arraysBelow,
    sites: new Map(units.map(({ graph, sites }) => [graph, sites])),
    compareContributions: (left, right) =>
      input.compareContributions(left, right),
  };
}
