import { armClaimsProbe, disarmClaimsProbe } from './claims/claimsProbe';
import type { CorpusScene } from './corpus/types';
import { fullWalkProbe, type ViewCall } from './fullWalk/fullWalkProbe';
import { observeFullWalk } from './fullWalk/observeFullWalk';
import { engineProbe } from './probe/engineProbe';

/** One Solve's journal at view start, its view call, and what the Solve returned and seeded. */
export interface ObservedSolve {
  readonly label: string;
  readonly call: ViewCall;
  readonly named: ReadonlySet<string>;
  readonly seeds: string[];
  evaluations?: readonly { instance: number; declaration: string; hasError: boolean }[];
  flagHosts?: readonly string[];
}

/** Run a scene with W, the engine probe and the claims probe; return each Solve's record. */
export async function observeSolves(scene: CorpusScene): Promise<{ solves: ObservedSolve[]; differences: string[] }> {
  const lists = armClaimsProbe();
  const solves: ObservedSolve[] = [];
  let named: ReadonlySet<string> = new Set();
  engineProbe.onSolve = ({ result, flagHosts }) => {
    const last = solves[solves.length - 1];
    if (!last) return;
    last.evaluations = result.evaluations.map(({ instance, declaration, error }) => ({
      instance,
      declaration: String(declaration),
      hasError: error !== undefined,
    }));
    last.flagHosts = [...flagHosts];
  };
  try {
    const { differences } = await observeFullWalk(scene, {
      onViewStart: (call) => {
        void call.solution.root.output;
        named = new Set([...(call.journal?.computed ?? []), ...(call.journal?.registerTargets ?? [])]);
      },
      inspect: (call, label) => {
        solves.push({ label, call, named, seeds: lists.seeds.splice(0) });
      },
    });
    return { solves, differences };
  } finally {
    engineProbe.onSolve = undefined;
    disarmClaimsProbe();
  }
}

/**
 * Count, while the product walk runs, each iteration of a Set and the keys it yields, through an
 * own iterator that shadows the prototype's until the view returns.
 * @param set - The Solve input's previouslyLiveInstances
 * @param counts - Receives the runs and the keys
 */
export function countIterations(set: ReadonlySet<number>, counts: { runs: number; keys: number }): void {
  const iterate = Reflect.get(Object.getPrototypeOf(set), Symbol.iterator) as (this: ReadonlySet<number>) => Iterator<number>;
  Object.defineProperty(set, Symbol.iterator, {
    configurable: true,
    value(this: ReadonlySet<number>) {
      const iterator = iterate.call(this);
      if (!fullWalkProbe.frames) return iterator;
      counts.runs++;
      return {
        next: () => {
          const step = iterator.next();
          if (!step.done) counts.keys++;
          return step;
        },
        [Symbol.iterator]() {
          return this;
        },
      };
    },
  });
}
