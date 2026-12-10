import { createFailureScenes } from './claims/createFailureScenes';
import { createNotLiveScenes } from './claims/createNotLiveScenes';
import { createPresenceScenes } from './claims/createPresenceScenes';
import { createProverScenes } from './claims/createProverScenes';
import { createRuleReadingScenes } from './claims/createRuleReadingScenes';
import { type StaleSlotSolve } from './claims/observeStaleSlots';
import type { AnswerPaths } from './claims/staleSlotProbe';
import { createCorpus } from './corpus/createCorpus';
import type { CorpusScene } from './corpus/types';
import { createFindingScenes } from './fullWalk/createFindingScenes';
import { createOtherFamilyScenes } from './fullWalk/createOtherFamilyScenes';
import { createViewScenes } from './fullWalk/createViewScenes';

/** Totals of a family over its Solves with a preceding view. */
export interface FamilyStale {
  solves: number;
  /** Slots where the preceding bindings answer a held lifetime live in the opened directory. */
  answered: number;
  /** The path every slot's answer took. */
  paths: AnswerPaths;
  stale: number;
  staleReached: number;
  /** The first ten stale answers, each with its scene and Solve. */
  firstStale: string[];
  /** Every stale answer at a reached slot whose lifetime was not published. */
  premise: string[];
  /** Solves where the close's departures, the product's or the frozen walk's lost lifetimes differ. */
  departedDiffer: string[];
  w: string[];
}

export const emptyFamily = (): FamilyStale => ({
  solves: 0,
  answered: 0,
  paths: { provisional: 0, rowHeldReading: 0, rowOtherReading: 0, noHead: 0, headUnpublished: 0, other: 0 },
  stale: 0,
  staleReached: 0,
  firstStale: [],
  premise: [],
  departedDiffer: [],
  w: [],
});

/** Add one Solve's record to a family total. */
export function addSolve(totals: FamilyStale, where: string, solve: StaleSlotSolve): void {
  totals.solves++;
  totals.answered += solve.answered;
  for (const key of Object.keys(totals.paths) as (keyof AnswerPaths)[])
    totals.paths[key] += solve.paths[key];
  totals.stale += solve.stale.length;
  totals.staleReached += solve.stale.filter((line) => / reached/.test(line)).length;
  for (const line of solve.stale)
    if (totals.firstStale.length < 10) totals.firstStale.push(`${where} ${line}`);
  for (const line of solve.premise) totals.premise.push(`${where} ${line}`);
  const sorted = (lines: readonly string[]) => [...lines].sort().join(', ');
  if (
    sorted(solve.frozenGone) !== sorted(solve.productGone) ||
    sorted(solve.closeDeparted.filter((line) => solve.frozenGone.includes(line))) !==
      sorted(solve.closeDeparted)
  )
    totals.departedDiffer.push(
      `${where} frozen [${sorted(solve.frozenGone)}] product [${sorted(solve.productGone)}] close [${sorted(solve.closeDeparted)}]`,
    );
}

export const families: Readonly<Record<string, () => readonly CorpusScene[]>> = {
  K: createCorpus,
  view: createViewScenes,
  otherFamily: () => createOtherFamilyScenes([]),
  finding: () => Object.values(createFindingScenes()),
  prover: () => Object.values(createProverScenes()).map(({ scene }) => scene),
  failure: () => Object.values(createFailureScenes()),
  notLive: () => Object.values(createNotLiveScenes()),
  ruleReading: () => Object.values(createRuleReadingScenes()),
  presence: () => Object.values(createPresenceScenes()),
};
