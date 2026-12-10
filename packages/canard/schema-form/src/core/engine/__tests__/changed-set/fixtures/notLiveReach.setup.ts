import { type ReachSolve } from './claims/observeNotLiveReach';
import { createCorpus } from './corpus/createCorpus';

/** Totals of a corpus over its Solves. */
export interface CorpusReach {
  solves: number;
  visited: number;
  skipped: number;
  lifetimes: { source: number; binding: number; new: number };
  onlyA: number;
  onlyB: number;
  both: number;
  neither: string[];
  allocated: number;
  allocatedNotA: string[];
  departedProvisional: string[];
  sharedSlots: string[];
  provisional: { max: number; total: number };
  visitedPerSolve: { max: number; total: number };
}

export const emptyTotals = (): CorpusReach => ({
  solves: 0,
  visited: 0,
  skipped: 0,
  lifetimes: { source: 0, binding: 0, new: 0 },
  onlyA: 0,
  onlyB: 0,
  both: 0,
  neither: [],
  allocated: 0,
  allocatedNotA: [],
  departedProvisional: [],
  sharedSlots: [],
  provisional: { max: 0, total: 0 },
  visitedPerSolve: { max: 0, total: 0 },
});

/** Add one Solve's reach to a corpus total, naming each listed case by scene and Solve. */
export function addSolve(
  totals: CorpusReach,
  where: string,
  { reach }: Pick<ReachSolve, 'reach'>,
): void {
  totals.solves++;
  totals.visited += reach.visited;
  totals.skipped += reach.skipped;
  for (const kind of ['source', 'binding', 'new'] as const)
    totals.lifetimes[kind] += reach.lifetimes[kind];
  totals.onlyA += reach.onlyA;
  totals.onlyB += reach.onlyB;
  totals.both += reach.both;
  totals.allocated += reach.allocated;
  for (const line of reach.neither) totals.neither.push(`${where} ${line}`);
  for (const line of reach.allocatedNotA)
    totals.allocatedNotA.push(`${where} ${line}`);
  for (const line of reach.departedProvisional)
    totals.departedProvisional.push(`${where} ${line}`);
  for (const line of reach.sharedSlots)
    totals.sharedSlots.push(`${where} ${line}`);
  totals.provisional.max = Math.max(
    totals.provisional.max,
    reach.provisionalEntries,
  );
  totals.provisional.total += reach.provisionalEntries;
  totals.visitedPerSolve.max = Math.max(
    totals.visitedPerSolve.max,
    reach.visited,
  );
  totals.visitedPerSolve.total += reach.visited;
}

export const corpusK = createCorpus();
