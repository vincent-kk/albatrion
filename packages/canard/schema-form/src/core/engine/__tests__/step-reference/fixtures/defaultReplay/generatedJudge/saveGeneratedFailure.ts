import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inspect } from 'node:util';

import type { ReplayScene } from '../types';
import { formatBorrowReplayLiteral } from './formatBorrowReplayLiteral';
import type { GeneratedReplayMismatch } from './readGeneratedReplayChecks';

/**
 * Print the minimized failure and optionally keep its full comparison operands.
 * @param name - File-safe label identifying the failing seed and execution order
 * @param scene - Reduced scene that keeps the failure
 * @param mismatches - The channels and operands from running that scene again
 * @returns A test error whose message contains a pasteable replay
 */
export function saveGeneratedFailure(
  name: string, scene: ReplayScene, mismatches: readonly GeneratedReplayMismatch[],
): Error {
  const literal = formatBorrowReplayLiteral(scene);
  const folder = process.env.SCHEMA_FORM_REPLAY_ARTIFACT_DIR;
  if (folder) {
    writeFileSync(join(folder, name + '.scene.ts'), 'export const scene = ' + literal + ';\n');
    for (const arm of ['actual', 'expected'] as const)
      writeFileSync(join(folder, name + '.' + arm + '.txt'),
        inspect(mismatches.map(({ channel, [arm]: value }) => [channel, value]), {
          depth: null, maxArrayLength: null, maxStringLength: null,
        }) + '\n');
  }
  const channels = mismatches.map(({ channel }) => channel).join(', ');
  return new Error(`${name} · ${channels}\n${literal}`);
}
