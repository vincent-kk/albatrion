import { isPlainObject } from '@winglet/common-utils/filter';
import { clone } from '@winglet/common-utils/object';

import { compileCondition } from '../../../../__tests__/step-reference/compileCondition';
import type { ConditionProvider } from '../../../../__tests__/step-reference/compileCondition';
import { compileSchema } from '../../../../__tests__/step-reference/compileSchema';
import { initialSources } from '../../../../__tests__/step-reference/initialSources';
import { listFields } from '../../../../__tests__/step-reference/listFields';
import { solveOccurrenceLayout } from '../../../../__tests__/step-reference/settleInput/solveOccurrenceLayout';
import type { Schema, State } from '../../../../__tests__/step-reference/types';
import type { ModelData } from '../../../types/modelData';
import type { SolveInput } from '../../../types/solve';
import { isModelValue } from '../../utils/source/isModelValue';
import { makeSolveInput } from '../makeSolveInput';
import { bindReferenceMemory } from './bindReferenceMemory';
import { bindReferenceSources } from './bindReferenceSources';

/**
 * Run the reference Solve and prepare the same current raw sources for the engine.
 * @param schema - Same analyzed authored form on both sides
 * @param state - Reference commit or checkpoint after applying caller writes
 * @param provider - Same pure schema condition provider for both calculations
 * @param isLoad - Whether this is the load before any schema defaults or reactions
 * @returns Reference projection and the engine input, with both isolated from the original state
 */
export const replayReferenceSolve = (
  schema: Schema,
  state: State,
  provider: ConditionProvider = compileCondition,
  isLoad = false,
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
  const root = sources.get('root');
  const original = state.loadSnapshot;
  const loadAnchor =
    root && isModelValue(original)
      ? { ...root, value: original, hasSource: original !== undefined }
      : undefined;
  const input: SolveInput = {
    ...incoming,
    context,
    predicate: (condition, value) => provider(condition)?.(value),
    sources,
    load:
      isLoad && loadAnchor
        ? {
            scopes: [[]],
            anchors: [{ source: loadAnchor, origin: { kind: 'input' } }],
          }
        : undefined,
    memory: bindReferenceMemory(state, before),
    previouslyLiveInstances: new Set(
      [...previous.values()]
        .filter(({ isLive }) => isLive)
        .map(({ instance }) => instance),
    ),
    nextInstance: state.nextInstance,
    disableAutomaticWrites: state.disableAutomaticWrites === true,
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
      whole: new Set(),
      loadInitial: isLoad
        ? initialSources(template, [{ path: '', value: original }])
        : undefined,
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
    new Map(),
    new Map(),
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
