import { authoredCallReplayScenes } from './authoredCallReplayScenes';
import { eligibilityReplayScenes } from './eligibilityReplayScenes';
import { outputLayoutReplayScenes } from './outputLayoutReplayScenes';
import { outputPathReplayScenes } from './outputPathReplayScenes';
import { lineageReplayScenes } from './lineageReplayScenes';
import { borrowedFormulaReplays } from './borrowedFormulaReplays';
import { contractDefaultReplays } from './contractDefaultReplays';
import { createCompoundFormulaScene } from './createCompoundFormulaScene';
import { createHeldCompoundScene } from './createHeldCompoundScene';
import { dormantBindingScene } from './dormantBindingScene';
import { recursiveInjectionLayers } from './recursiveInjectionLayers';
import { editDefaultReplays } from './editDefaultReplays';
import { producerReplays } from './extendedDefaultReplays';
import { flagFailureReplays } from './flagFailureReplays';
import { lateStageReplays } from './lateStageReplays';
import { notLiveReplayScenes } from './notLiveReplayScenes';
import { orderShiftReplayScenes } from './orderShiftReplayScenes';
import { borrowedContentReplayScenes } from './borrowedContentReplayScenes';
import { borrowAuditCoverageScenes } from './borrowAuditCoverageScenes';
import { borrowAuditReplayScenes } from './borrowAuditReplayScenes';
import { openingCoverageReplayScenes } from './openingCoverageReplayScenes';
import { loadTypeLifetimeReplayScenes } from './loadTypeLifetimeReplayScenes';
import { nativeInputGuardScenes, rankShiftGuardScenes } from './nativeInputGuardScenes';
import { openingExtentGuardScenes } from './openingExtentGuardScenes';
import { orderTermReplayScenes } from './orderTermReplayScenes';
import { publicationSpliceReplays } from './publicationSpliceReplays';
import { reachedViewReplays } from './reachedViewReplays';
import { taintReplayScenes } from './taintReplayScenes';
import { soleInvalidationScenes } from './soleInvalidationScenes';
import type { ReplayScene } from './types';

/** Shape ledger and wiring to the replay cases, with previous independent pins retained. */
export const replayCorpus = {
  scale: [
    ['independent (fixed leaf reach)', 'flat', '/v0', '/v0'],
    ['enabling chain', 'chain', '/v0', '/v0'],
    ['shared supplier', 'shared-gate', '/v0', '/v0'],
    ['container over children', 'container', '/box/v0', '/box'],
    ['bidirectional ring', 'cycle', '/v0', '/v0'],
    ['array extent', 'array-length', '/list/0/value', '/list/0'],
    ['unary supplied depth', 'deep', '/value', '/next'],
    ['automatic-off flat', 'automatic-off', '/v0', '/v0'],
  ],
  producer: [
    ['attached handlers in an unchanged run', producerReplays.attached],
    ['array of records', producerReplays.records],
    ['union alternative', producerReplays.alternative],
    ['terminal container', producerReplays.terminal],
    ['siblings reading their parent through one hub', producerReplays.parentReads],
    ['nested equal writers', producerReplays.equalWriters],
    ['ring with a one-way wait', producerReplays.oneWayWait],
  ],
  contract: [
    ['context-only flag with attached sibling', contractDefaultReplays.contextReader],
    ['two-hub parent and children cycle', contractDefaultReplays.twoHubs, [[12]]],
    ['note 4a reciprocal insertion', contractDefaultReplays.insertReciprocal,
      [[3, 'B'], [4, 'A']]],
    ['note 4a reciprocal insertion with latent B', contractDefaultReplays.insertLatentReciprocal,
      [[2, 'X'], [3, 'A']]],
    ['note 4a reciprocal deletion', contractDefaultReplays.deleteReciprocal,
      [[4, 'A'], [3, 'B']]],
    ['refusal at depth 513', contractDefaultReplays.refusedDepth],
    ['alternative A to B to A', contractDefaultReplays.roundTrip],
    ['terminal source and strategy opening', contractDefaultReplays.opening],
    ['terminal opening and closing change a remote flag read', contractDefaultReplays.openingFlag],
    ['directed four-cycle peeling', contractDefaultReplays.peelDirectedCycle],
    ['alternating ring removal', contractDefaultReplays.alternateRing],
    ['three-leaf star split', contractDefaultReplays.splitStar],
  ],
  edits: [
    { name: 'records insert, remove and move', scene: editDefaultReplays.recordsReordered },
    {
      name: '4a reciprocal insertion within one load',
      scene: editDefaultReplays.insertReciprocal,
      initial: ['X:A', 'X:B', 'A:B'],
      edited: ['X:A', 'X:B', 'A:B', 'B:A'],
      first: 'A',
    },
    {
      name: '4a latent reciprocal insertion within one load',
      scene: editDefaultReplays.insertLatentReciprocal,
      initial: ['X:B', 'A:B'],
      edited: ['X:B', 'A:B', 'B:A'],
      first: 'A',
    },
    {
      name: '4a reciprocal deletion within one load',
      scene: editDefaultReplays.deleteReciprocal,
      initial: ['X:A', 'X:B', 'A:B', 'B:A'],
      edited: ['X:A', 'X:B', 'A:B'],
      first: 'B',
    },
  ],
  pinned: [
    ['latent bridge (six orderings)', 'settlementBaselines.test.ts'],
    ['gate withdrawal mid-load', 'defaultReplay.test.ts'],
    ['protected recursive extent', 'defaultReplay.test.ts'],
    ['first checkpoint restored after a failed Solve', 'defaultReplay.test.ts'],
    ['refused default', 'defaultReplay.test.ts'],
    ['fixed reach beside unrelated gated siblings (page-row work)', 'gatedCheckpointRows.test.ts'],
  ],
  reachedView: [...reachedViewReplays, ...publicationSpliceReplays, ...flagFailureReplays, ...notLiveReplayScenes, ...soleInvalidationScenes, ...orderShiftReplayScenes, ...orderTermReplayScenes, ...loadTypeLifetimeReplayScenes, ...borrowAuditReplayScenes, ...taintReplayScenes, ...borrowedContentReplayScenes, ...openingCoverageReplayScenes, ...borrowAuditCoverageScenes, ...authoredCallReplayScenes, ...nativeInputGuardScenes, ...rankShiftGuardScenes, ...openingExtentGuardScenes],
  lateStages: lateStageReplays,
  borrowedFormulas: borrowedFormulaReplays,
  compoundFormulas: [
    { opaque: false, compound: createCompoundFormulaScene(64, false), held: createHeldCompoundScene(false) },
    { opaque: true, compound: createCompoundFormulaScene(64, true), held: createHeldCompoundScene(true) },
  ],
  compoundScalar: createCompoundFormulaScene(64, false, 'number'),
  dormantBindings: {
    ...producerReplays.alternative,
    operations: [
      ...producerReplays.alternative.operations ?? [],
      { kind: 'write', path: '/kind', value: 'a' },
    ],
  },
  dormantAllocation: dormantBindingScene,
  recursiveInjectionLayers,
  lineage: lineageReplayScenes,
  outputPaths: outputPathReplayScenes,
  outputLayouts: outputLayoutReplayScenes,
  eligibility: eligibilityReplayScenes,
} satisfies {
  scale: readonly [string, import('../../../scale-table/fixtures/scenarios/defaultScenarios').DefaultScenario, string, string][];
  producer: readonly [string, ReplayScene][];
  contract: readonly [string, ReplayScene[], (readonly [number, string?])[]?][];
  edits: readonly ({
    name: string; scene: ReplayScene;
    initial?: readonly string[]; edited?: readonly string[]; first?: string;
  })[];
  pinned: readonly [string, string][];
  reachedView: readonly (readonly [string, ReplayScene])[];
  lateStages: Readonly<Record<string, ReplayScene>>;
  borrowedFormulas: Readonly<Record<string, ReplayScene>>;
  compoundFormulas: readonly { opaque: boolean; compound: ReplayScene; held: ReplayScene }[];
  compoundScalar: ReplayScene;
  dormantBindings: ReplayScene;
  dormantAllocation: ReplayScene;
  recursiveInjectionLayers: ReplayScene;
  lineage: readonly (readonly [string, ReplayScene])[];
  outputPaths: readonly (readonly [string, ReplayScene])[];
  outputLayouts: readonly (readonly [string, ReplayScene])[];
  eligibility: readonly (readonly [string, ReplayScene])[];
};
