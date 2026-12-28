import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import type { GraphInput } from '../../../../../structures/contract/types/graphInput';
import { CONTEXT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type {
  CompiledGraph,
  FieldFacts,
} from '../../../../../structures/graph/types/compiledGraph';
import type { Graph } from '../../../../../structures/graph/types/graph';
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
import { isBelowRecursion } from './isBelowRecursion';
import { markArraysBelow } from './markArraysBelow';

/**
 * Compile the whole root and its templates with a single set of admission rules.
 * @param input - The contract describing the static root.
 * @param admission - What the declarations of the whole form ask of the compiler.
 * @returns The compiled graph or the first unsupported feature.
 */
export function compileRoot(
  input: GraphInput,
  admission: Admission,
): CompiledGraph | string {
  const directGates = admission.hasGate;
  const root: CompileUnit = {
    directGates,
    compareContributions: input.compareContributions,
    graph: createGraph(),
    drafts: [],
    parent: null,
    array: -1,
    sites: new Map(),
    holders: [],
    compilation: {
      admission,
      get root() {
        return root;
      },
      cellsByAddress: new Map(),
      placeRank: input.placeRank,
      readRank: input.readRank,
      templates: new Map(),
      gateNumbers: { byText: new Map(), byGate: new Map() },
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
  const visited = new Map<CompileUnit, boolean>();
  if (units.some((unit) => isBelowRecursion(unit, visited)))
    root.graph.hasRecursiveLayout = true;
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
    const refusal = bindSourceRoutes(unit);
    if (refusal) return refusal;
  }
  finalize(root.graph);
  root.graph.contractGates = directGates;
  if (admission.hasInjection)
    bindInjectionDeclarations(units, facts, input);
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
