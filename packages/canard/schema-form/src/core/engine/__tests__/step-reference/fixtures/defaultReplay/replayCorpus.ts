import { contractDefaultReplays } from './contractDefaultReplays';
import { producerReplays } from './extendedDefaultReplays';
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
    ['directed four-cycle peeling', contractDefaultReplays.peelDirectedCycle],
    ['alternating ring removal', contractDefaultReplays.alternateRing],
    ['three-leaf star split', contractDefaultReplays.splitStar],
  ],
  pinned: [
    ['latent bridge (six orderings)', 'settlementBaselines.test.ts'],
    ['gate withdrawal mid-load', 'defaultReplay.test.ts'],
    ['protected recursive extent', 'defaultReplay.test.ts'],
    ['first checkpoint restored after a failed Solve', 'defaultReplay.test.ts'],
    ['refused default', 'defaultReplay.test.ts'],
  ],
} satisfies {
  scale: readonly [string, import('../../../scale-table/fixtures/scenarios/defaultScenarios').DefaultScenario, string, string][];
  producer: readonly [string, ReplayScene][];
  contract: readonly [string, ReplayScene[], (readonly [number, string?])[]?][];
  pinned: readonly [string, string][];
};
