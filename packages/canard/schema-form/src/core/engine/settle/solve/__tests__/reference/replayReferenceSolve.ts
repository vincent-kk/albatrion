import { isPlainObject } from '@winglet/common-utils/filter';
import { clone } from '@winglet/common-utils/object';

import { compileCondition } from '../../../../__tests__/step-reference/compileCondition';
import type { ConditionProvider } from '../../../../__tests__/step-reference/compileCondition';
import { compileSchema } from '../../../../__tests__/step-reference/compileSchema';
import { listFields } from '../../../../__tests__/step-reference/listFields';
import { solveOccurrenceLayout } from '../../../../__tests__/step-reference/settleInput/solveOccurrenceLayout';
import type { Schema, State } from '../../../../__tests__/step-reference/types';
import type { ModelData } from '../../../types/modelData';
import type { SolveInput } from '../../../types/solve';
import { makeSolveInput } from '../makeSolveInput';
import { bindFirstSolveFacts } from './bindFirstSolveFacts';
import { bindReferenceMemory } from './bindReferenceMemory';
import { bindReferenceSources } from './bindReferenceSources';
import type { FirstSolveFacts } from './firstSolveFacts';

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
  const template = compileSchema(schema, provider);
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
  const raw = clone(state.sources);
  let nextInstance = state.nextInstance;
  const failures = new Map<
    string,
    { path: string; schemaPath: string; target?: number }
  >();
  const solution = solveOccurrenceLayout(
    template,
    raw,
    {
      previous,
      context: state.context,
      keys: state.memory.keys,
      whole: facts.whole,
      loadInitial: facts.loadInitial,
      automatic: state.disableAutomaticWrites ? 'off' : 'on',
      shuffle: (elements) => [...elements],
      recordFailure: ({ instance, path, schemaPath }, target) => {
        failures.set(JSON.stringify([instance, schemaPath, target]), {
          path,
          schemaPath,
          target,
        });
      },
      clearFailure: (instance, schemaPath, target) => {
        failures.delete(JSON.stringify([instance, schemaPath, target]));
      },
    },
    () => nextInstance++,
    new Map(facts.lineage),
    new Map(facts.counts),
  );
  return {
    input,
    solution,
    before,
    after: listFields(template, raw),
    byReferenceSlot,
    failures: [...failures.values()],
  };
};
