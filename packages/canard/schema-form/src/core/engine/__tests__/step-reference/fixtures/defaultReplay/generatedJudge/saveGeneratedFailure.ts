import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inspect } from 'node:util';

import type { runDefaultReplay } from '../runDefaultReplay';
import type { ReplayScene } from '../types';
import { formatBorrowReplayLiteral } from './formatBorrowReplayLiteral';
import { readGeneratedReplayArtifact } from './readGeneratedReplayArtifact';
import type { GeneratedReplayMismatch } from './readGeneratedReplayChecks';

/** An optional existing directory where evidence from minimized replays is written. */
export const artifactFolder = process.env.SCHEMA_FORM_REPLAY_ARTIFACT_DIR;

/**
 * Print the minimized failure and optionally keep its full comparison operands.
 * @param name - File-safe label identifying the failing seed and execution order
 * @param scene - Reduced scene that keeps the failure
 * @param mismatches - The channels and operands from running that scene again
 * @param fingerprint - Digest of the original scene's exact ordered differences
 * @param arms - The two reduced replays
 * @returns A test error whose message contains a pasteable replay
 */
export function saveGeneratedFailure(
  name: string, scene: ReplayScene, mismatches: readonly GeneratedReplayMismatch[],
  fingerprint: string, arms: Readonly<Record<'actual' | 'expected', ReturnType<typeof runDefaultReplay>>>,
): Error {
  const literal = formatBorrowReplayLiteral(scene);
  if (artifactFolder) {
    writeFileSync(join(artifactFolder, name + '.fingerprint'), fingerprint + '\n');
    writeFileSync(join(artifactFolder, name + '.scene.ts'), 'export const scene = ' + literal + ';\n');
    for (const arm of ['actual', 'expected'] as const)
      writeFileSync(join(artifactFolder, name + '.' + arm + '.txt'),
        inspect({
          mismatches: mismatches.map(({ channel, [arm]: value }) => [channel, value]),
          replay: readGeneratedReplayArtifact(arms[arm]),
        }, { depth: null, maxArrayLength: null, maxStringLength: null }) + '\n');
  }
  const channels = mismatches.map(({ channel }) => channel).join(', ');
  return new Error(`${name} · ${channels}\n${literal}`);
}
