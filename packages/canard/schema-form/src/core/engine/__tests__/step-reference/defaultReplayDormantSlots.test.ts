import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { compareDefaultReplay } from './fixtures/defaultReplay/compareDefaultReplay';
import { getDefaultReplays } from './fixtures/defaultReplay/getDefaultReplays';
import { replayCorpus } from './fixtures/defaultReplay/replayCorpus';

it('keeps dormant slot and path winners across a borrowed alternative transition and return', async () => {
  const read = async (variant: 'current' | 'frozen') => {
    const paths: (readonly [string, number])[][] = [];
    let dormantBorrowed = 0;
    const replay = await buildDefaultReplay(variant, {
      capture: {
        paths(readings: ReadonlyMap<string, number>) { paths.push([...readings]); },
        borrow(preorderWidth: number, liveWidth: number) { dormantBorrowed += preorderWidth - liveWidth; },
      },
      transform(code, path) {
        if (!path.endsWith('/solve/utils/view/collectSolvedView.ts')) return code;
        const anchor = '    instancesByPath,\n    instancesBySlot,\n    flagEvaluations:';
        if (code.split(anchor).length !== 2) throw new Error('Missing path winner probe');
        const filled = code.replace(anchor, anchor.replace('    instancesByPath,', '    instancesByPath: (replayProbe.paths(instancesByPath), instancesByPath),'));
        if (variant === 'frozen') return filled;
        const borrow = 'borrowedCount += liveEnd - live;';
        if (filled.split(borrow).length !== 2) throw new Error('Missing dormant borrow probe');
        return filled.replace(borrow, `replayProbe.borrow(preorderEnd - preorder, liveEnd - live);\n${borrow}`);
      },
    });
    return { trace: replay(replayCorpus.dormantBindings), paths, dormantBorrowed };
  };
  const reference = await read('frozen');
  const current = await read('current');
  compareDefaultReplay(current.trace, reference.trace, 'dormant slot winners');
  expect(current.paths).toEqual(reference.paths);
  expect(current.paths.some((paths) => paths.some(([path]) => path === '/before'))).toBe(true);
  expect(current.dormantBorrowed).toBeGreaterThan(0);
}, 120_000);

it('matches fresh provisional allocations when dormant record fields lose installed lifetimes', async () => {
  await getDefaultReplays(replayCorpus.dormantAllocation, 'fresh provisional allocations');
}, 120_000);

it('keeps publication facts through distinct injection layers of a recursive branch', async () => {
  await getDefaultReplays(replayCorpus.recursiveInjectionLayers, 'recursive branch over injection layers');
}, 120_000);
