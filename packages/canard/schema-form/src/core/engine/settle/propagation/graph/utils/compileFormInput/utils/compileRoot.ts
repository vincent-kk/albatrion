import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import type { FormInput } from '../../../../../types/engineContract/formInput';
import { CONTEXT } from '../../../../constants/occurrenceKinds';
import type { CompileUnit, PendingArray } from '../../../../types/compileUnit';
import type { CompiledForm, FieldFacts } from '../../../../types/compiledForm';
import type { Graph } from '../../../../types/graph';
import { bindWaitingGates } from '../../bindWaitingGates';
import { finalize } from '../../finalize';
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
 * @returns The compiled form or the first unsupported feature.
 */
export function compileRoot(
  input: FormInput,
  directGates: boolean,
  fixedInjections = false,
  recursiveProperties?: ReadonlySet<string>,
): CompiledForm | string {
  const ungatedReferences = recursiveProperties !== undefined;
  const root: CompileUnit = {
    directGates,
    fixedInjections,
    ungatedReferences,
    recursiveProperties,
    compareContributions: input.compareContributions,
    g: createGraph(),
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
  for (let i = 0; feature === undefined && i < pending.length; i++)
    feature = compileTemplates(pending[i], units, pending);
  if (feature !== undefined) return feature;
  const contextSlot = addOccurrence(root.g, CONTEXT, '', $.Context, -1, 0);
  root.g.contextSlots.push([$.Context, contextSlot]);
  const facts = new Map<Graph, readonly FieldFacts[]>();
  const arraysBelow = new Map<Graph, readonly boolean[]>();
  for (const unit of units) {
    const bound = bindUnitRules(unit, contextSlot);
    if (typeof bound === 'string') return bound;
    facts.set(unit.g, bound);
    arraysBelow.set(unit.g, markArraysBelow(unit.g, bound.length));
  }
  finalizeBindings(units);
  try {
    finalize(root.g, false, new Set());
    root.g.contractGates = directGates;
  } catch (error) {
    if (error instanceof RankingRefusal) return error.refusal;
    throw error;
  }
  if (directGates) {
    if (
      units.every(
        ({ g }) => !g.boundGates?.size && g.ownGate.every((gate) => gate < 0),
      )
    )
      return 'gate';
    if (
      units.some(
        ({ g }) =>
          g.loops.length > 0 || g.xmember.some((member) => member !== null),
      )
    )
      return 'loop';
    bindGateArgumentReads(units);
    bindWaitingGates(root.g);
  }
  if (
    fixedInjections &&
    !bindInjectionDeclarations(root.g, facts, (left, right) =>
      input.compareContributions(left, right),
    ) &&
    !ungatedReferences
  )
    return 'controls.injectTo';
  if (ungatedReferences && hasUnsupportedReferenceRules(units)) return 'ref';
  if (ungatedReferences)
    rankLayoutFormulas(units, (left, right) =>
      input.compareContributions(left, right),
    );
  bindCoordinates(root.g, [...facts.keys()], directGates);
  return {
    graph: root.g,
    fields: facts.get(root.g)!,
    facts,
    arraysBelow,
    contextSlot,
    failures: root.sink,
    compareContributions: (left, right) =>
      input.compareContributions(left, right),
  };
}
