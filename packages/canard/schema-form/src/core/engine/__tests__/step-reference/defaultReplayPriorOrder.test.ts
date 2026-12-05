import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { readReplayCorpusCases } from './fixtures/defaultReplay/readReplayCorpusCases';

it('uses the selected prior publication order or has no selected predecessor', async () => {
  let scene = '';
  let tapped = false;
  let suppliedWithoutPredecessor = 0;
  const suppliedWithPredecessor: string[] = [];
  const replay = await buildDefaultReplay('current', {
    capture: {
      prior(useSupplied: boolean, hasSelectedPredecessor: boolean) {
        if (!useSupplied) return;
        if (hasSelectedPredecessor) suppliedWithPredecessor.push(scene);
        else suppliedWithoutPredecessor++;
      },
    },
    transform(code, path) {
      if (!path.endsWith('/solve/utils/view/collectSolvedView.ts')) return code;
      tapped = true;
      const anchor = 'let unclaimedInput = suppliedPrior?.size ?? 0;';
      if (code.split(anchor).length !== 2) throw new Error('Missing prior publication order probe');
      return code.replace(anchor, `replayProbe.prior(suppliedPrior !== undefined, beforeCheckpoint !== undefined);
        ${anchor}`);
    },
  });
  for (const [shape, variant, form] of readReplayCorpusCases()) {
    scene = [shape, variant].filter(Boolean).join(' / ');
    replay(form);
  }
  console.info('REPLAY_PRIOR_ORDER', { suppliedWithoutPredecessor, suppliedWithPredecessor });
  expect(tapped).toBe(true);
  expect(suppliedWithoutPredecessor).toBeGreaterThan(0);
  expect(suppliedWithPredecessor).toEqual([]);
}, 120_000);
