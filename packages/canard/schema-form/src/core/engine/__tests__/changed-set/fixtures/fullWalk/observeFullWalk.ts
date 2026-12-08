import { runScene } from '../corpus/runScene';
import type { CorpusRoot, CorpusScene } from '../corpus/types';
import { compareViewSnapshots } from './compareViewSnapshots';
import type { FrozenWalkMutation } from './frozen/core/engine/settle/solve/utils/view/collectSolvedView';
import {
  disarmFullWalkProbe,
  fullWalkProbe,
  type ViewCall,
} from './fullWalkProbe';
import { PERTURBATION_NAMES, perturbSnapshot } from './perturbSnapshot';
import { readFlagFacts } from './readFlagFacts';
import { readProductFlagEvaluations } from './readProductFlagEvaluations';
import { readSnapshotAddresses, readViewSnapshot } from './readViewSnapshot';

/** What judge W records for one scene. */
export interface FullWalkObservation {
  /** View calls compared, one per Solve that reached the view. */
  readonly views: number;
  /** `<step> solve <n> <difference>` for every member where the product and the frozen walk differ. */
  readonly differences: string[];
  /** Per perturbation: the views where it changed something, and how many of those W saw. */
  readonly perturbations: Record<string, { applied: number; seen: number }>;
}

/** Options of one observation. */
export interface FullWalkOptions {
  /** A deliberate defect of the frozen walk. */
  readonly mutation?: FrozenWalkMutation;
  /** Also run every snapshot perturbation; off for runs that only need the comparison. */
  readonly perturbs?: boolean;
  /** Reads the inputs of each call before the product walk starts. */
  readonly onViewStart?: (call: ViewCall) => void;
  /** Reads scene facts from each call, after both walks ran; `label` is `<step> solve <n>`. */
  readonly inspect?: (call: ViewCall, label: string) => void;
  /** Observes the root after each step has settled. */
  readonly afterStep?: (root: CorpusRoot, step: string) => void;
}

/**
 * Judge W's probe for one scene: after every view call, compare the product walk's result with
 * the frozen walk's on the same solution.
 * @param scene - Corpus scene to run
 * @param options - Mutation, perturbations and scene inspection
 * @returns The comparison record
 */
export async function observeFullWalk(
  scene: CorpusScene,
  options: FullWalkOptions = {},
): Promise<FullWalkObservation> {
  const differences: string[] = [];
  const perturbations: FullWalkObservation['perturbations'] = {};
  let views = 0;
  let step = '';
  let solveOfStep = 0;
  let previousFailures: string[] = [];
  fullWalkProbe.mutation = options.mutation;
  fullWalkProbe.onViewStart = options.onViewStart;
  fullWalkProbe.onView = (call) => {
    views++;
    solveOfStep++;
    const label = `${step} solve ${solveOfStep}`;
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
    previousFailures = productFacts.entries
      .filter(({ error }) => error !== undefined)
      .map(({ occurrence }) => occurrence);
    const productSnapshot = readViewSnapshot(product, addresses, productFacts);
    const readFrozenSnapshot = () =>
      readViewSnapshot(frozen, addresses, readFlagFacts(frozen.flagEvaluations, isComplete));
    for (const difference of compareViewSnapshots(productSnapshot, readFrozenSnapshot()))
      differences.push(`${label} ${difference}`);
    if (options.perturbs)
      for (const name of PERTURBATION_NAMES) {
        const frozenSnapshot = readFrozenSnapshot();
        const record = (perturbations[name] ??= { applied: 0, seen: 0 });
        if (!perturbSnapshot(frozenSnapshot, name, productSnapshot)) continue;
        record.applied++;
        if (compareViewSnapshots(productSnapshot, frozenSnapshot).length > 0)
          record.seen++;
      }
    options.inspect?.(call, label);
  };
  try {
    await runScene(
      scene,
      (next) => {
        step = next;
        solveOfStep = 0;
      },
      options.afterStep,
    );
  } finally {
    disarmFullWalkProbe();
  }
  return { views, differences, perturbations };
}
