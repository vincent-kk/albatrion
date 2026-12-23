import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';
import { KEY_JOIN_SEPARATOR } from '@/schema-form/core/engine/foundations/constants/cacheKey';
import { DECLARATION_ROLE_DECLARATION } from '@/schema-form/core/engine/foundations/constants/declaration';

import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import { SELECTION } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type {
  SelectedFacts,
  SelectionContribution,
  SelectionPlan,
} from '../../../../../../structures/graph/types/selection';
import { CONDITION_PROPERTY_KEY } from '../../../../constants/gateCondition';
import type { CompileUnit } from '../../../../types/compileUnit';
import { addOccurrence } from '../addOccurrence';
import { bindConjunctionGate } from './bindConjunctionGate';
import { bindSelectionContribution } from './bindSelectionContribution';
import { bindSelectionRules } from './bindSelectionRules';
import { readLoadingFacts } from './readLoadingFacts';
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
  const isBranchOnly = contributions.every(({ input }) =>
    input.gates.some(({ condition }) => CONDITION_PROPERTY_KEY in condition),
  );
  const scope = { twins, candidates, kinds, facts, isBranchOnly };
  const resolve = (key: string, chosen: readonly SelectionContribution[]) =>
    readSelectedFacts(graph, scope, key, chosen);
  const resolveWhere = (applies: (at: SelectionContribution) => boolean) =>
    resolve(
      contributions
        .flatMap((at, index) => (applies(at) ? [index] : []))
        .join(KEY_JOIN_SEPARATOR),
      contributions.filter(applies),
    );
  const isFixed = ({ guards }: SelectionContribution) => guards.length === 0;
  const fixed = contributions.filter(isFixed);
  const initial = resolveWhere(isFixed);
  const loading = readLoadingFacts(contributions, resolveWhere);
  const conditional = fixed.length !== contributions.length;
  const occurrence = conditional
    ? addOccurrence(
        graph,
        SELECTION,
        graph.pointer[field],
        EMPTY_STRING,
        -1,
        graph.depth[field],
      )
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
    loading,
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
  for (const twin of twins) selections.set(twin, plan);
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
