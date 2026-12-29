import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';
import { KEY_JOIN_SEPARATOR } from '@/schema-form/core/engine/foundations/constants/cacheKey';

import type {
  EdgeInput,
  GateInput,
} from '../../../../../../structures/contract/types/graphInput';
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
import { bindWalk } from '../standings/bindWalk';
import { isJoinedGate } from './bindJoinedGate';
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
  const twins = [field, ...(graph.twinsAfter[field] ?? [])];
  const kinds = candidates[0].shape.kinds;
  const facts = new Map<string, SelectedFacts>();
  const isBranchOnly = contributions.every(({ input }) =>
    waitsForTag(input.gates),
  );
  const scope = { twins, candidates, kinds, facts, isBranchOnly };
  const resolve = (applied: AppliedContributions) =>
    readSelectedFacts(graph, scope, applied);
  const walk = bindWalk(unit, field, contributions, context);
  const resolveWhere = (applies: (at: SelectionContribution) => boolean) => {
    const indices = contributions.flatMap((at, index) =>
      applies(at) ? [index] : [],
    );
    return resolve(
      walk
        ? orderApplied(
            { contributions, candidates },
            walk,
            indices,
            () => false,
            isUndecided,
          )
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
  // Declarations that all apply always still change their last one where the place decides their order.
  const conditional =
    fixed.length !== contributions.length ||
    (walk !== undefined &&
      (walk.order.read.size > 0 ||
        walk.ways.some((ways) => ways.some(({ guards }) => guards.length > 0))));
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
    ...(walk && { walk }),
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

/** Tell whether a tag chooses a declaration on every way to it. */
const waitsForTag = (gates: readonly GateInput[]): boolean =>
  gates.some((gate) =>
    isJoinedGate(gate)
      ? gate.condition.lists.every(waitsForTag)
      : CONDITION_PROPERTY_KEY in gate.condition,
  );

/** Reads where a declaration stands at the place while nothing is decided. */
const isUndecided = (): undefined => undefined;
