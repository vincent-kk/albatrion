import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';
import { KEY_JOIN_SEPARATOR } from '@/schema-form/core/engine/foundations/constants/cacheKey';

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
import { bindPlaceOrder } from '../bindTemplateRoot/bindPlaceOrder';
import { findRootSite } from '../findRootSite';
import { bindConjunctionGate } from './bindConjunctionGate';
import { bindContributions } from './bindContributions';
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
  const loading = readLoadingFacts(resolveWhere);
  const parent = graph.parent[field];
  const roots = contributions.map(({ edge, input }) =>
    findRootSite(unit, { parent, edge }, input),
  );
  const placeOrder = bindPlaceOrder(unit, roots);
  // Declarations that all apply always still change their last one where the place decides their order.
  const conditional =
    fixed.length !== contributions.length || placeOrder !== undefined;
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
  const plan: SelectionPlan = {
    ...scope,
    ...(placeOrder && { placeOrder: { ...placeOrder, roots } }),
    initial,
    loading,
    resolve,
    occurrence,
    contributions,
    keys: new Map(),
  };
  const selections = (graph.selections ??= new Map());
  if (occurrence >= 0) selections.set(occurrence, plan);
  for (const twin of twins) selections.set(twin, plan);
  bindConjunctionGate(unit, plan);
  return bindSelectionRules(unit, plan);
}
