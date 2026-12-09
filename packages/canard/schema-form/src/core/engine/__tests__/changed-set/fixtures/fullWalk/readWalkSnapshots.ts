import type { ViewCall } from './fullWalkProbe';
import { readFlagFacts } from './readFlagFacts';
import { readProductFlagEvaluations } from './readProductFlagEvaluations';
import {
  type ViewSnapshot,
  readSnapshotAddresses,
  readViewSnapshot,
} from './readViewSnapshot';

/** Both walks of one view call as judge W compares them. */
export interface WalkSnapshots {
  /** The product walk's snapshot, its flag facts read from the Solve's outcomes. */
  readonly product: ViewSnapshot;
  /** A fresh frozen snapshot on every call, so that a perturbation edits its own copy. */
  readonly readFrozen: () => ViewSnapshot;
  /** Occurrences whose flag the product reported failed in this call, for the next call. */
  readonly failures: string[];
}

/**
 * Read the snapshots of one view call the one way every judge reads them.
 * @param call - A view call where both walks ran
 * @param label - `<step> solve <n>`, named in the error when a walk did not run
 * @param previousFailures - `failures` of the preceding view call of the same scene
 * @returns The product snapshot, the frozen snapshot reader and this call's failing occurrences
 * @throws Error when the product or the frozen walk did not run
 */
export function readWalkSnapshots(
  call: ViewCall,
  label: string,
  previousFailures: readonly string[],
): WalkSnapshots {
  const { product, frozen, input } = call;
  if (!product || !frozen) throw new Error(`${label}: a walk did not run`);
  const addresses = readSnapshotAddresses(input, product, frozen);
  const { exhausted, lineageFailure, arrayFailure } = call.solution;
  const isComplete = exhausted.length === 0 && !lineageFailure && !arrayFailure;
  const productFacts = readFlagFacts(
    readProductFlagEvaluations(call, product),
    isComplete,
    previousFailures,
  );
  return {
    product: readViewSnapshot(product, addresses, productFacts),
    readFrozen: () =>
      readViewSnapshot(frozen, addresses, readFlagFacts(frozen.flagEvaluations, isComplete)),
    failures: productFacts.entries
      .filter(({ error }) => error !== undefined)
      .map(({ occurrence }) => occurrence),
  };
}
