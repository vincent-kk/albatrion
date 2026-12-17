import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import type { GraphInput } from '../../../../../structures/contract/types/graphInput';
import { CONTEXT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit, PendingArray } from '../../../types/compileUnit';
import type { CompiledGraph, FieldFacts } from '../../../../../structures/graph/types/compiledGraph';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { bindWaitingGates } from '../../bindWaitingGates';
import { finalize } from '../../finalize';
import {
  REFUSAL_CONTROLS_INJECT_TO,
  REFUSAL_GATE,
  REFUSAL_LOOP,
  REFUSAL_RECURSIVE_REFERENCE,
} from '../../../constants/compileRefusal';
import { RankingRefusal } from './RankingRefusal';
import { addOccurrence } from './addOccurrence';
import { bindGateArgumentReads } from './bindGateArgumentReads';
import { bindInjectionDeclarations } from './bindInjectionDeclarations';
import { compileField } from './compileField';
import { bindCoordinates } from './compileRoot/bindCoordinates';
import { bindUnitRules } from './compileRoot/bindUnitRules';
import { finalizeBindings } from './compileSelectionField/finalizeBindings';
import { compileTemplates } from './compileTemplates';
import { createGraph } from './createGraph';
import { hasUnsupportedReferenceRules } from './hasUnsupportedReferenceRules';
import { markArraysBelow } from './markArraysBelow';
import { rankLayoutFormulas } from './rankLayoutFormulas';

/**
 * Compile the whole root and its templates with a single set of admission rules.
 * @param input - The contract describing the static root.
 * @param directGates - Whether to support authored direct activation and departure settings.
 * @param fixedInjections - Whether the layout supports fixed-route injection declarations.
 * @param recursiveProperties - Back edges to materialize on demand during reference compilation.
 * @returns The compiled graph or the first unsupported feature.
 */
export function compileRoot(
  input: GraphInput,
  directGates: boolean,
  fixedInjections = false,
  recursiveProperties?: ReadonlySet<string>,
): CompiledGraph | string {
  const ungatedReferences = recursiveProperties !== undefined;
  const root: CompileUnit = {
    directGates,
    fixedInjections,
    ungatedReferences,
    recursiveProperties,
    compareContributions: input.compareContributions,
    graph: createGraph(),
    drafts: [],
    parent: null,
    array: -1,
    sink: { causes: undefined, sites: new Map() },
    holders: [],
    cells: new Map(),
  };
  const units = [root];
  const pending: PendingArray[] = [];
  let feature = compileField(root, input.root, -1, undefined, pending);
  for (let pendingIndex = 0; feature === undefined && pendingIndex < pending.length; pendingIndex++)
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
  try {
    finalize(root.graph, false, new Set());
    root.graph.contractGates = directGates;
  } catch (error) {
    if (error instanceof RankingRefusal) return error.refusal;
    throw error;
  }
  if (directGates) {
    if (
      units.every(
        ({ graph }) =>
          !graph.boundGates?.size && graph.ownGate.every((gate) => gate < 0),
      )
    )
      return REFUSAL_GATE;
    if (
      units.some(
        ({ graph }) =>
          graph.loops.length > 0 ||
          graph.xmember.some((member) => member !== null),
      )
    )
      return REFUSAL_LOOP;
    bindGateArgumentReads(units);
    bindWaitingGates(root.graph);
  }
  if (
    fixedInjections &&
    !bindInjectionDeclarations(root.graph, facts, (left, right) =>
      input.compareContributions(left, right),
    ) &&
    !ungatedReferences
  )
    return REFUSAL_CONTROLS_INJECT_TO;
  if (ungatedReferences && hasUnsupportedReferenceRules(units)) return REFUSAL_RECURSIVE_REFERENCE;
  if (ungatedReferences)
    rankLayoutFormulas(units, (left, right) =>
      input.compareContributions(left, right),
    );
  bindCoordinates(root.graph, [...facts.keys()], directGates);
  return {
    graph: root.graph,
    fields: facts.get(root.graph)!,
    facts,
    arraysBelow,
    contextSlot,
    failures: root.sink,
    compareContributions: (left, right) =>
      input.compareContributions(left, right),
  };
}
