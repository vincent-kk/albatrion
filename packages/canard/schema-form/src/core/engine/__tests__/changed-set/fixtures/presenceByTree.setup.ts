import { createFailureScenes } from './claims/createFailureScenes';
import { createNotLiveScenes } from './claims/createNotLiveScenes';
import { createProverScenes } from './claims/createProverScenes';
import { createRuleReadingScenes } from './claims/createRuleReadingScenes';
import { type PresenceSolve, observePresence } from './claims/observePresence';
import { createCorpus } from './corpus/createCorpus';
import type { CorpusScene } from './corpus/types';
import { createFindingScenes } from './fullWalk/createFindingScenes';
import { createOtherFamilyScenes } from './fullWalk/createOtherFamilyScenes';
import { createViewScenes } from './fullWalk/createViewScenes';

/** Totals of a family over its Solves with a preceding view. */
export interface FamilyPresence {
  solves: number;
  asked: number;
  differences: string[];
  departures: number;
  w: string[];
  /** Theorem U by object identity: `unnamed` counts replaced or new objects J.computed does not name at the view's start. */
  theorem: {
    compared: number;
    replaced: number;
    added: number;
    unnamed: number;
    noTree: number;
  };
  /** The same count against J.computed when both walks have returned. */
  unnamedAtEnd: number;
  /** Of those named at start, the ones whose liveness or public children differ from P's occurrence. */
  unnamedChanged: string[];
  parents: { checked: number; exceptions: string[]; noTree: number };
  departureRoots: Record<string, string[]>;
  presenceLookups: { max: number; total: number };
}

export const emptyFamily = (): FamilyPresence => ({
  solves: 0,
  asked: 0,
  differences: [],
  departures: 0,
  w: [],
  theorem: { compared: 0, replaced: 0, added: 0, unnamed: 0, noTree: 0 },
  unnamedAtEnd: 0,
  unnamedChanged: [],
  parents: { checked: 0, exceptions: [], noTree: 0 },
  departureRoots: {},
  presenceLookups: { max: 0, total: 0 },
});

/** Add one Solve's record to a family total, naming each listed case by scene and Solve. */
export function addSolve(
  totals: FamilyPresence,
  where: string,
  { presence }: Pick<PresenceSolve, 'presence'>,
): void {
  totals.solves++;
  totals.asked += presence.asked;
  totals.departures += presence.departures.length;
  for (const line of presence.differences)
    totals.differences.push(`${where} ${line}`);
  if (presence.theorem === 'no P tree') totals.theorem.noTree++;
  else {
    totals.theorem.compared += presence.theorem.compared;
    totals.theorem.replaced += presence.theorem.replaced;
    totals.theorem.added += presence.theorem.added;
    totals.theorem.unnamed += presence.theorem.unnamed.length;
    for (const line of presence.theorem.unnamedChanged)
      totals.unnamedChanged.push(`${where} ${line}`);
  }
  if (presence.theoremAtEnd !== 'no P tree')
    totals.unnamedAtEnd += presence.theoremAtEnd.unnamed.length;
  if (presence.parents === 'no P tree') totals.parents.noTree++;
  else {
    totals.parents.checked += presence.parents.checked;
    for (const line of presence.parents.exceptions)
      totals.parents.exceptions.push(`${where} ${line}`);
  }
  for (const line of presence.departureRoots) {
    const rule = line.replace(/^#\d+ \S* /, '').replace(/:.*$/, '');
    (totals.departureRoots[rule] ??= []).push(`${where} ${line}`);
  }
  totals.presenceLookups.max = Math.max(
    totals.presenceLookups.max,
    presence.presenceLookups,
  );
  totals.presenceLookups.total += presence.presenceLookups;
}

/** Run scenes with W and total their presence records; W's differences are recorded, not asserted. */
export async function observeFamily(scenes: readonly CorpusScene[]): Promise<{
  totals: FamilyPresence;
  byScene: Record<string, PresenceSolve[]>;
}> {
  const totals = emptyFamily();
  const byScene: Record<string, PresenceSolve[]> = {};
  for (const scene of scenes) {
    const { solves, differences } = await observePresence(scene);
    for (const line of differences) totals.w.push(`${scene.name} ${line}`);
    byScene[scene.name] = solves;
    for (const solve of solves)
      addSolve(totals, `${scene.name} ${solve.label}`, solve);
  }
  return { totals, byScene };
}

export const prover = createProverScenes();

export const families: Readonly<Record<string, readonly CorpusScene[]>> = {
  K: createCorpus(),
  view: createViewScenes(),
  otherFamily: createOtherFamilyScenes([]),
  finding: Object.values(createFindingScenes()),
  prover: Object.values(prover).map(({ scene }) => scene),
  failure: Object.values(createFailureScenes()),
  notLive: Object.values(createNotLiveScenes()),
  ruleReading: Object.values(createRuleReadingScenes()),
};
