import { isPlainObject } from '@winglet/common-utils/filter';

import { compileCondition } from '../../../../__tests__/step-reference/compileCondition';
import type { ConditionProvider } from '../../../../__tests__/step-reference/compileCondition';
import { listFields } from '../../../../__tests__/step-reference/listFields';
import type { Schema, State } from '../../../../__tests__/step-reference/types';
import type { ModelData } from '../../../types/modelData';
import type { SolveInput } from '../../../types/solve';
import { makeSolveInput } from '../makeSolveInput';
import { bindFirstSolveFacts } from './bindFirstSolveFacts';
import { bindReferenceMemory } from './bindReferenceMemory';
import { bindReferenceSources } from './bindReferenceSources';
import type { FirstSolveFacts } from './firstSolveFacts';
import { runReferenceLayout } from './runReferenceLayout';

/**
 * Run the reference Solve and prepare the same current raw sources for the engine.
 * @param schema - Same analyzed authored form on both sides
 * @param state - Reference commit or checkpoint after applying caller writes
 * @param facts - Captured inputs to the first Solve after the reference writer
 * @param provider - Same pure schema condition provider for both calculations
 * @returns Reference projection and the engine input, with both isolated from the original state
 */
export const replayReferenceSolve = (
  schema: Schema,
  state: State,
  facts: FirstSolveFacts,
  provider: ConditionProvider = compileCondition,
) => {
  const { template } = facts;
  const before = listFields(template, state.sources);
  const incoming = makeSolveInput(schema, undefined);
  const { sources, byReferenceSlot } = bindReferenceSources(
    incoming,
    state,
    before,
  );
  const previous = new Map(
    [...state.committed.values()].map((reading) => [reading.instance, reading]),
  );
  const context = isPlainObject<Readonly<Record<string, ModelData>>>(
    state.context,
  )
    ? state.context
    : {};
  const input: SolveInput = {
    ...incoming,
    context,
    predicate: (condition, value) => provider(condition)?.(value),
    sources,
    memory: bindReferenceMemory(state, before),
    previouslyLiveInstances: new Set(
      [...previous.values()]
        .filter(({ isLive }) => isLive)
        .map(({ instance }) => instance),
    ),
    nextInstance: state.nextInstance,
    disableAutomaticWrites: state.disableAutomaticWrites === true,
    ...bindFirstSolveFacts(before, sources, facts),
  };
  return {
    input,
    before,
    byReferenceSlot,
    ...runReferenceLayout(state, facts, previous, false),
    reverseReferenceOrder: () =>
      runReferenceLayout(state, facts, previous, true),
  };
};
