import { createFailureScenes } from './claims/createFailureScenes';
import { createNotLiveScenes } from './claims/createNotLiveScenes';
import { createPresenceScenes } from './claims/createPresenceScenes';
import { createProverScenes } from './claims/createProverScenes';
import { createRuleReadingScenes } from './claims/createRuleReadingScenes';
import { type AskedSolve, observeAskedClose } from './claims/observeAskedClose';
import { createCorpus } from './corpus/createCorpus';
import type { CorpusScene } from './corpus/types';
import { createFindingScenes } from './fullWalk/createFindingScenes';
import { createOtherFamilyScenes } from './fullWalk/createOtherFamilyScenes';
import { createViewScenes } from './fullWalk/createViewScenes';

/** Totals of a family over its Solves with a preceding view. */
export interface FamilyAsked {
  solves: number;
  lifetimes: number;
  asked: number;
  departedBy: Record<string, number>;
  differences: string[];
  kept: { same: number; equal: number; differ: string[] };
  lemma: { checked: number; exceptions: string[] };
  unreached: { checked: number; noTree: number; exceptions: string[] };
  lookups: { walk: number; after: Record<string, number>; exceptions: string[] };
  w: string[];
}

export const emptyFamily = (): FamilyAsked => ({
  solves: 0,
  lifetimes: 0,
  asked: 0,
  departedBy: { 'no-hold': 0, a: 0, b: 0, c: 0 },
  differences: [],
  kept: { same: 0, equal: 0, differ: [] },
  lemma: { checked: 0, exceptions: [] },
  unreached: { checked: 0, noTree: 0, exceptions: [] },
  lookups: { walk: 0, after: {}, exceptions: [] },
  w: [],
});

/** Add one Solve's record to a family total, naming each listed case by scene and Solve. */
export function addSolve(totals: FamilyAsked, where: string, solve: AskedSolve): void {
  totals.solves++;
  totals.lifetimes += solve.lifetimes;
  totals.asked += solve.asked;
  for (const [term, count] of Object.entries(solve.departedBy))
    totals.departedBy[term] += count;
  for (const line of solve.differences) totals.differences.push(`${where} ${line}`);
  totals.kept.same += solve.kept.same;
  totals.kept.equal += solve.kept.equal;
  for (const line of solve.kept.differ) totals.kept.differ.push(`${where} ${line}`);
  totals.lemma.checked += solve.lemma.checked;
  for (const line of solve.lemma.exceptions) totals.lemma.exceptions.push(`${where} ${line}`);
  if (solve.unreached === 'no P tree') totals.unreached.noTree++;
  else {
    totals.unreached.checked += solve.unreached.checked;
    for (const line of solve.unreached.exceptions)
      totals.unreached.exceptions.push(`${where} ${line}`);
  }
  totals.lookups.walk += solve.lookups.walk;
  for (const [caller, count] of Object.entries(solve.lookups.after))
    totals.lookups.after[caller] = (totals.lookups.after[caller] ?? 0) + count;
  for (const line of solve.lookups.exceptions)
    totals.lookups.exceptions.push(`${where} ${line}`);
}

/** Run scenes with W and total their records; W's differences are recorded, not asserted. */
export async function observeFamily(scenes: readonly CorpusScene[]): Promise<FamilyAsked> {
  const totals = emptyFamily();
  for (const scene of scenes) {
    const { solves, differences } = await observeAskedClose(scene);
    for (const line of differences) totals.w.push(`${scene.name} ${line}`);
    for (const { label, solve } of solves) addSolve(totals, `${scene.name} ${label}`, solve);
  }
  return totals;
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
  presence: Object.values(createPresenceScenes()),
};
