import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inspect } from 'node:util';

import type { runDefaultReplay } from '../runDefaultReplay';
import type { ReplayScene } from '../types';
import { formatBorrowReplayLiteral } from './formatBorrowReplayLiteral';
import { readGeneratedReplayArtifact } from './readGeneratedReplayArtifact';
import type { GeneratedReplayDifference } from './readGeneratedReplayDifferences';

/**
 * Print the witness together with the operands, and optionally save the two runs.
 * @param name - File-safe seed and replay order
 * @param scene - Reduced replay that reproduces the difference
 * @param reduced - Exact differences from the reduced witness
 * @param original - Exact differences from the original scene
 * @param arms - Current and reference results of the reduced replay
 * @param folder - Optional existing directory for detailed evidence
 * @returns A test error listing original channels with the pasteable witness and its operands
 */
export function saveGeneratedFailure(
  name: string, scene: ReplayScene, reduced: readonly GeneratedReplayDifference[],
  original: readonly GeneratedReplayDifference[],
  arms: Readonly<Record<'actual' | 'expected', ReturnType<typeof runDefaultReplay>>>,
  folder?: string,
): Error {
  const literal = formatBorrowReplayLiteral(scene);
  if (folder) {
    writeFileSync(join(folder, name + '.differences.ts'), 'export const differences = ' + formatBorrowReplayLiteral(original) + ';\n');
    writeFileSync(join(folder, name + '.reduced.ts'), 'export const differences = ' + formatBorrowReplayLiteral(reduced) + ';\n');
    writeFileSync(join(folder, name + '.scene.ts'), 'export const scene = ' + literal + ';\n');
    for (const arm of ['actual', 'expected'] as const)
      writeFileSync(join(folder, name + '.' + arm + '.txt'),
        inspect({
          differences: reduced.map(({ channel, path, [arm]: value }) => [channel, path, value]),
          replay: readGeneratedReplayArtifact(arms[arm]),
        }, { depth: null, maxArrayLength: null, maxStringLength: null }) + '\n');
  }
  const paths = new Map<string, string>();
  for (const { channel, path } of original)
    if (!paths.has(channel)) paths.set(channel, path || '/');
  const locations = [...paths].map(([channel, path]) => `  ${channel} at ${path}`);
  return new Error(`${name}\nOriginal failing channels: \n${locations.join('\n')}\n${literal}\nDiffering operands in the reduced replay:\n${formatBorrowReplayLiteral(reduced)}`);
}
