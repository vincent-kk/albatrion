import { step } from './step';
import type { Call, Operation, Schema, State, Switches } from './types';

/**
 * Observe a settlement schedule while retaining layer boundaries for call comparison.
 * @param schema - Same authored form for both schedules.
 * @param state - Identical pre-operation commit.
 * @param operation - Caller operation to settle.
 * @param switches - Policy options shared by the schedules.
 * @param seed - Compatible Solve and actual invocation permutation.
 * @returns The committed result, chosen defaults and raw and multiset layer logs.
 */
export function readScheduledOperation(
  schema: Schema,
  state: State | undefined,
  operation: Operation,
  switches: Switches,
  seed: number,
) {
  const layers: (readonly Call[])[] = [];
  const defaultPaths: string[] = [];
  const { calls, ...result } = step(
    schema,
    state,
    operation,
    switches,
    seed,
    (event) => {
      if (event.kind === 'inject') layers.push(event.calls);
      if (event.kind === 'default') defaultPaths.push(event.path);
    },
  );
  const layerMultisets = layers.map((layer) =>
    [...layer].sort(
      (left, right) =>
        left.declaration - right.declaration || left.instance - right.instance,
    ),
  );
  return { result, calls, defaultPaths, layerMultisets };
}
