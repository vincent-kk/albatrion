import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import {
  KEY_JOIN_SEPARATOR,
} from '@/schema-form/core/engine/foundations/constants/cacheKey';

import {
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import { SELECTION } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../../types/compileUnit';
import type {
  SelectedFacts,
  SelectionContribution,
  SelectionPlan,
} from '../../../../../../structures/graph/types/selection';
import { addOccurrence } from '../addOccurrence';
import { bindConjunctionGate } from './bindConjunctionGate';
import { bindSelectionContribution } from './bindSelectionContribution';
import { bindSelectionRules } from './bindSelectionRules';
import { readSelectedFacts } from './readSelectedFacts';

/**
 * Bind an address's candidates and canonical store after the layout is compiled.
 * @param unit - The graph being compiled.
 * @param field - The address's first field occurrence.
 * @param candidates - Edges of the address in layout order.
 * @param context - The context coordinate.
 * @returns The first refusal, or undefined when the rules have been bound.
 */
export function bindSelectionPlan(
  unit: CompileUnit,
  field: number,
  candidates: readonly EdgeInput[],
  context: number,
): string | undefined {
  const { graph } = unit;
  const contributions = bindContributions(unit, field, candidates, context);
  if (typeof contributions === 'string') return contributions;
  const twins = [field, ...(graph.twinsAfter[field] ?? [])];
  const kinds = candidates[0].shape.kinds;
  const facts = new Map<string, SelectedFacts>();
  const scope = { twins, candidates, kinds, facts };
  const resolve = (key: string, chosen: readonly SelectionContribution[]) =>
    readSelectedFacts(graph, scope, key, chosen);
  const fixed = contributions.filter(({ guards }) => guards.length === 0);
  const initial = resolve(
    contributions
      .flatMap(({ guards }, index) => (guards.length ? [] : [index]))
      .join(KEY_JOIN_SEPARATOR),
    fixed,
  );
  const conditional = fixed.length !== contributions.length;
  const occurrence = conditional
    ? addOccurrence(graph, SELECTION, graph.pointer[field], EMPTY_STRING, -1, graph.depth[field])
    : -1;
  const affectsLiveness =
    conditional &&
    (twins.length > 1 ||
      !fixed.some(({ input }) => input.role === DECLARATION_ROLE_DECLARATION));
  const affectsOutput =
    affectsLiveness ||
    contributions.some(
      ({ input, guards }) =>
        guards.length > 0 &&
        (input.derived !== undefined ||
          (input.kinds?.explicit === true && !input.admissionOnly)),
    );
  const plan: SelectionPlan = {
    ...scope,
    initial,
    resolve,
    occurrence,
    contributions,
    affectsLiveness,
    affectsOutput,
    keys: new Map(),
    anyDefault: contributions.some(
      ({ input }) => input.default?.value !== undefined,
    ),
  };
  const selections = (graph.selections ??= new Map());
  if (occurrence >= 0) selections.set(occurrence, plan);
  for (const twin of twins) {
    selections.set(twin, plan);
    if (plan.anyDefault) (graph.defaultFields ??= new Set()).add(twin);
  }
  bindConjunctionGate(unit, plan);
  return bindSelectionRules(unit, plan);
}

/** Bind and sort each declaration or overlay contributed by the candidates. */
function bindContributions(
  unit: CompileUnit,
  field: number,
  candidates: readonly EdgeInput[],
  context: number,
): SelectionContribution[] | string {
  const contributions: SelectionContribution[] = [];
  for (const edge of candidates)
    for (const input of edge.contributions) {
      const result = bindSelectionContribution(
        unit,
        field,
        edge,
        input,
        context,
      );
      if (typeof result === 'string') return result;
      contributions.push(result);
    }
  return contributions.sort((left, right) =>
    unit.compareContributions(left.input, right.input),
  );
}
