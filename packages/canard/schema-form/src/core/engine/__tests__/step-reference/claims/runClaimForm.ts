import { compileSchema } from '../compileSchema';
import { step } from '../step';
import type { TraceEvent } from '../traceTypes';
import type { Result } from '../types';
import { classifyReload } from './classifyReload';
import { generateClaimForm } from './generateClaimForm';
import { orderCauses } from './orderCauses';
import { outputDifferences } from './outputDifferences';
import { permuteSchema } from './permuteSchema';
import { reaches } from './reaches';
import { traceInfluences } from './traceInfluences';

/** One path-level output difference and its causal witnesses. */
interface ExplainedDifference {
  /** Caller operation index, including the initial load at zero. */
  operation: number;
  /** Output pointer. */
  path: string;
  /** Original output at the path. */
  original: unknown;
  /** Independent replay's output at the path. */
  replayed: unknown;
  /** Named mechanisms detected for this path. */
  causes: string[];
}

/**
 * Execute the fresh-load and text-order claims separately from the same caller history.
 * @param seed - Reproducible input and permutation selection.
 * @param observeReload - Optional assertion over the saved commit and its independent reload.
 * @returns Form attributes and path-level differences from both comparisons.
 */
export function runClaimForm(
  seed: number,
  observeReload?: (operation: number, saved: Result, reload: Result) => void,
): {
  hasLoop: boolean;
  operationCount: number;
  reloadCount: number;
  c9Count: number;
  c9: ExplainedDifference[];
  source: Omit<ExplainedDifference, 'causes'>[];
  reloadShape?: 'admission' | 'type';
  features?: readonly string[];
  fresh: ExplainedDifference[];
  order: ExplainedDifference[];
} {
  const { schema, operations, reloadShape, features } = generateClaimForm(seed);
  const permuted = permuteSchema(schema, seed + 101);
  const template = compileSchema(schema);
  const fresh: ExplainedDifference[] = [];
  const order: ExplainedDifference[] = [];
  const source: Omit<ExplainedDifference, 'causes'>[] = [];
  const c9: ExplainedDifference[] = [];
  let reloadCount = 0;
  let c9Count = 0;
  const history: TraceEvent[] = [];
  let original: Result | undefined;
  let alternate: Result | undefined;
  let hasLoop = false;

  for (const [index, operation] of operations.entries()) {
    const originalTrace: TraceEvent[] = [];
    const reloadTrace: TraceEvent[] = [];
    const alternateTrace: TraceEvent[] = [];
    original = step(schema, original?.state, operation, {}, 0, (event) =>
      originalTrace.push(event),
    );
    alternate = step(permuted, alternate?.state, operation, {}, 0, (event) =>
      alternateTrace.push(event),
    );
    const output = original.readings.get('')?.output;
    if (!original.state.failedReadings) {
      const reload = step(
        schema,
        undefined,
        { kind: 'load', value: output, context: original.state.context },
        {},
        0,
        (event) => reloadTrace.push(event),
      );
      observeReload?.(index, original, reload);
      reloadCount++;
      const classified = classifyReload(
        schema,
        template,
        original,
        reload,
        reloadTrace,
      );
      const changes = classified.fresh.map((difference) => ({
        operation: index,
        ...difference,
      }));
      fresh.push(...changes);
      source.push(
        ...classified.source.map((difference) => ({
          operation: index,
          ...difference,
        })),
      );
      if (classified.eligibleC9) {
        c9Count++;
        c9.push(...changes);
      }
    }
    hasLoop ||= [...originalTrace, ...reloadTrace, ...alternateTrace].some(
      (event) => event.kind === 'solve' && event.loopPaths.length > 0,
    );

    history.push(...originalTrace, ...alternateTrace);
    const orderDifferences = outputDifferences(
      output,
      alternate.readings.get('')?.output,
    );
    if (orderDifferences.length > 0) {
      const evidence = orderCauses(history);
      const edges = traceInfluences(history);
      for (const difference of orderDifferences) {
        const causes = evidence
          .filter(({ path }) => reaches(path, difference.path, edges))
          .map(({ cause }) => cause);
        order.push({
          operation: index,
          ...difference,
          causes: [...new Set(causes)],
        });
      }
    }
  }
  return {
    hasLoop,
    operationCount: operations.length,
    reloadCount,
    c9Count,
    c9,
    source,
    reloadShape,
    features,
    fresh,
    order,
  };
}
