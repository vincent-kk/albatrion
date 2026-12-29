import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';
import { KEY_JOIN_SEPARATOR } from '@/schema-form/core/engine/foundations/constants/cacheKey';

import { RECENT_LIMIT } from '../../../../../../../../foundations/constants/recentLimit';
import { createRecentMap } from '../../../../../../../../foundations/utils/cache/recentMap';
import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import { SELECTION } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type {
  AppliedContributions,
  SelectedFacts,
  SelectionContribution,
  SelectionPlan,
} from '../../../../../../structures/graph/types/selection';
import { orderApplied } from '../../../../../../structures/state/utils/selections/orderApplied';
import { CONDITION_PROPERTY_KEY } from '../../../../constants/gateCondition';
import type { CompileUnit } from '../../../../types/compileUnit';
import { addOccurrence } from '../addOccurrence';
import { bindConjunctionGate } from './bindConjunctionGate';
import { bindContributions } from './bindContributions';
import { bindSelectionRules } from './bindSelectionRules';
import { bindStandings } from './bindStandings';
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
  const twins = [field, ...(graph.twinsAfter[field] ?? [])];
  const kinds = candidates[0].shape.kinds;
  const facts = createRecentMap<string, SelectedFacts>(RECENT_LIMIT);
  const isBranchOnly = contributions.every(({ input }) =>
    input.gates.some(({ condition }) => CONDITION_PROPERTY_KEY in condition),
  );
  const scope = { twins, candidates, kinds, facts, isBranchOnly };
  // These two are compared with what a field has, however long ago it was selected.
  const lasting: SelectedFacts[] = [];
  const resolve = (applied: AppliedContributions) =>
    lasting.find(({ key }) => key === applied.key) ??
    readSelectedFacts(graph, scope, applied);
  const placeOrder = bindStandings(unit, graph.parent[field], contributions);
  const resolveWhere = (applies: (at: SelectionContribution) => boolean) => {
    const indices = contributions.flatMap((at, index) =>
      applies(at) ? [index] : [],
    );
    return resolve(
      placeOrder
        ? orderApplied({ contributions }, placeOrder, indices, isUndecided)
        : {
            key: indices.join(KEY_JOIN_SEPARATOR),
            contributions: indices.map((index) => contributions[index]),
          },
    );
  };
  const isFixed = ({ guards }: SelectionContribution) => guards.length === 0;
  const fixed = contributions.filter(isFixed);
  const initial = resolveWhere(isFixed);
  const loading = readLoadingFacts(resolveWhere);
  lasting.push(initial, loading);
  // Declarations that all apply always still change their last one where the place decides their order.
  const conditional =
    fixed.length !== contributions.length ||
    (placeOrder !== undefined && placeOrder.order.read.size > 0);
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
    ...(placeOrder && { placeOrder }),
    initial,
    loading,
    resolve,
    occurrence,
    contributions,
    keys: createRecentMap(RECENT_LIMIT),
  };
  const selections = (graph.selections ??= new Map());
  if (occurrence >= 0) selections.set(occurrence, plan);
  for (const twin of twins) selections.set(twin, plan);
  bindConjunctionGate(unit, plan);
  return bindSelectionRules(unit, plan);
}

/** Reads where a declaration stands at the place while nothing is decided. */
const isUndecided = (): undefined => undefined;
