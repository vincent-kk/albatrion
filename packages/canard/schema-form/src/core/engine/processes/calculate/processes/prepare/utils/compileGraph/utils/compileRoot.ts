import { publishStandings } from './standings/publishStandings';
import { createStandings } from './standings/createStandings';
import { createRepeatCounter } from '@/schema-form/core/engine/foundations/utils/repeats/createRepeatCounter';
import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import type { GraphInput } from '../../../../../structures/contract/types/graphInput';
import { CONTEXT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type {
  CompiledGraph,
  FieldFacts,
} from '../../../../../structures/graph/types/compiledGraph';
import type { Graph } from '../../../../../structures/graph/types/graph';
import type { Admission, CompileUnit, PendingTemplate } from '../../../types/compileUnit';
import { finalize } from '../../finalize';
import { addOccurrence } from './addOccurrence';
import { bindAbsentRows } from './bindAbsentRows';
import { bindInjectionDeclarations } from './bindInjectionDeclarations';
import { K_EVERY } from '../../../../../structures/contract/utils/kinds/kindBits';
import { bindSourceRoutes } from './bindSourceRoutes';
import { compileField } from './compileField';
import { bindCoordinates } from './compileRoot/bindCoordinates';
import { bindUnitRules } from './compileRoot/bindUnitRules';
import { finalizeBindings } from './compileSelectionField/finalizeBindings';
import { compileTemplates } from './compileTemplates';
import { createGraph } from './createGraph';
import { markRepeatingTemplates } from './markRepeatingTemplates';

/**
 * Compile the whole root and its templates with a single set of admission rules.
 * @param input - The contract describing the static root.
 * @param admission - What the declarations of the whole form ask of the compiler.
 * @returns The compiled graph or the first unsupported feature.
 * @throws When the definitions need too many templates (`createRepeatCounter`).
 */
export function compileRoot(
  input: GraphInput,
  admission: Admission,
): CompiledGraph | string {
  const { inputs } = input;
  const root: CompileUnit = {
    compareContributions: input.compareContributions,
    graph: { ...createGraph(), inputs },
    drafts: [],
    parent: null,
    parentOccurrence: -1,
    sites: new Map(),
    holders: [],
    ...createStandings(),
    compilation: {
      admission,
      get root() {
        return root;
      },
      cellsByAddress: new Map(),
      inputs,
      countRepeat: createRepeatCounter(),
      placeStanding: input.placeStanding,
      createDeclarationBinder: input.createDeclarationBinder,
      readRank: input.readRank,
      templates: new Map(),
    },
  };
  const units = [root];
  const pending: PendingTemplate[] = [];
  let feature = compileField(root, input.root, -1, undefined, pending);
  for (
    let pendingIndex = 0;
    feature === undefined && pendingIndex < pending.length;
    pendingIndex++
  )
    feature = compileTemplates(pending[pendingIndex], units, pending);
  if (feature !== undefined) return feature;
  markRepeatingTemplates(units);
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
  for (const unit of units) {
    const bound = bindUnitRules(unit, contextSlot);
    if (typeof bound === 'string') return bound;
    facts.set(unit.graph, bound);
  }
  for (const unit of units) publishStandings(unit);
  bindAbsentRows(units, contextSlot);
  finalizeBindings(units);
  for (const unit of units) {
    const refusal = bindSourceRoutes(unit);
    if (refusal) return refusal;
  }
  // The layouts were chosen by the kinds of a field. Without a stated type its value is not bound to them.
  for (const { graph, drafts } of units)
    for (const [local, draft] of drafts.entries())
      if (draft?.takesEveryValue) graph.accept[local] = K_EVERY;
  finalize(root.graph);
  bindInjectionDeclarations(units, facts, input);
  bindCoordinates([...facts.keys()]);
  return {
    graph: root.graph,
    fields: facts.get(root.graph)!,
    facts,
    sites: new Map(units.map(({ graph, sites }) => [graph, sites])),
  };
}
