import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

import { encodeReplayData } from '../encodeReplayData';
import type { runDefaultReplay } from '../runDefaultReplay';
import type { ReplayScene } from '../types';
import { formatBorrowReplayLiteral } from './formatBorrowReplayLiteral';
import { readFreshReplayComparison } from './readFreshReplayComparison';

/**
 * Record both histories against a common fresh mount of the current arm's final value.
 * @param folder - Existing destination for replay evidence
 * @param name - File-safe seed and replay order
 * @param run - Current bundle used for the fresh load
 * @param scene - Reduced authored scene
 * @param actual - Incremental current arm
 * @param expected - Incremental frozen arm
 * @returns Nothing; writes an auditable value comparison to the evidence directory
 */
export function saveGeneratedFreshLoad(
  folder: string, name: string, run: typeof runDefaultReplay, scene: ReplayScene,
  actual: ReturnType<typeof runDefaultReplay>, expected: ReturnType<typeof runDefaultReplay>,
): void {
  const step = (scene.operations ?? []).length;
  const fresh = readFreshReplayComparison(run, scene, actual, step);
  const frozen = { output: encodeReplayData(expected.outputs[step]), nodes: expected.nodeFlags?.[step] };
  const report = { ...fresh, frozen, frozenAgrees: isDeepStrictEqual(frozen, fresh.reloaded) };
  writeFileSync(join(folder, name + '.fresh.ts'), 'export const fresh = ' + formatBorrowReplayLiteral(report) + ';\n');
}
