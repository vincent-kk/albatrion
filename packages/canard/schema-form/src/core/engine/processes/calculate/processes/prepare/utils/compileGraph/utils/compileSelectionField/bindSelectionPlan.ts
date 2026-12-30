import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import { createInputMemo } from '../../../../../../../../foundations/utils/cache/inputMemo';
import type {
  EdgeInput,
  GateInput,
} from '../../../../../../structures/contract/types/graphInput';
import { SELECTION } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type {
  AppliedContributions,
  GateCoordinate,
  SelectedFacts,
  SelectionContribution,
  SelectionPlan,
} from '../../../../../../structures/graph/types/selection';
import { collectApplied } from '../../../../../../structures/state/utils/selections/collectApplied';
import { ANSWERS_LIMIT } from '../../../../../../../../foundations/constants/answersLimit';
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
  const { inputs } = unit.compilation;
  const contributions = bindContributions(unit, field, candidates, context);
  const twins = [field, ...(graph.twinsAfter[field] ?? [])];
  const facts = createInputMemo<SelectedFacts>(ANSWERS_LIMIT, inputs);
  const isBranchOnly = contributions.every(({ input }) =>
    waitsForTag(input.gates),
  );
  const scope = { twins, candidates, facts, isBranchOnly };
  // These two are compared with what a field has, however long ago it was selected.
  const lasting: SelectedFacts[] = [];
  const resolve = (applied: AppliedContributions) =>
    lasting.find(({ key }) => key === applied.key) ??
    readSelectedFacts(graph, scope, applied);
  const walk = bindWalk(unit, field, contributions, context);
  const resolveWhere = (holds: (guard: GateCoordinate) => boolean) =>
    resolve(collectApplied({ contributions, candidates, walk }, holds, isUndecided));
  const isFixed = ({ guards }: SelectionContribution) => guards.length === 0;
  const fixed = contributions.filter(isFixed);
  const initial = resolveWhere(() => false);
  const loading = readLoadingFacts(resolveWhere);
  lasting.push(initial, loading);
  // Declarations that all apply always still change their last one where the place decides their order, and their node where the value
  // chooses it. A condition on the field itself is no condition of its declarations (`bindConjunctionGate`).
  const conditional =
    fixed.length !== contributions.length ||
    initial.byValue !== undefined ||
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
    keys: createInputMemo(ANSWERS_LIMIT, inputs),
  };
  const selections = (graph.selections ??= new Map());
  if (occurrence >= 0) selections.set(occurrence, plan);
  for (const twin of twins) selections.set(twin, plan);
  bindConjunctionGate(unit, plan);
  return bindSelectionRules(unit, plan);
}

/** The answers for the ways of joined conditions (`waitsForTag`), which several others can lead through. */
const waiting = new WeakMap<object, boolean>();

/** Tell whether a tag chooses a declaration on every way to it. */
const waitsForTag = (gates: readonly GateInput[]): boolean =>
  gates.some((gate) => {
    if (!isJoinedGate(gate)) return CONDITION_PROPERTY_KEY in gate.condition;
    const { lists } = gate.condition;
    const answer = waiting.get(lists) ?? lists.every(waitsForTag);
    waiting.set(lists, answer);
    return answer;
  });

/** Reads where a declaration stands at the place while nothing is decided. */
const isUndecided = (): undefined => undefined;
