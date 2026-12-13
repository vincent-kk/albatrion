import { writeFileSync } from 'node:fs';

import type { CorpusScene } from '../corpus/types';
import { type FullWalkOptions, observeFullWalk } from './observeFullWalk';
import { readSolveFacts, type SolveFacts } from './readSolveFacts';

/** A scene's facts by `<step> solve <n>`, and W's differences in the same run. */
export interface SceneFacts {
  readonly facts: Record<string, SolveFacts>;
  readonly differences: string[];
}

/**
 * Run a scene with judge W and read its facts at the given pointers after every Solve. The
 * journal's computed set is copied after the root output is read, before the product walk.
 * @param scene - The scene
 * @param pointers - Pointers whose facts are read
 * @param options - More inspection of each call, and of its inputs before the root output is read
 * @returns The facts and W's differences
 */
export async function observeSceneFacts(
  scene: CorpusScene,
  pointers: readonly string[],
  options: Pick<FullWalkOptions, 'inspect' | 'onViewStart'> = {},
): Promise<SceneFacts> {
  const facts: Record<string, SolveFacts> = {};
  let computedAtStart = new Set<string>();
  const { differences } = await observeFullWalk(scene, {
    onViewStart: (call) => {
      options.onViewStart?.(call);
      void call.solution.root.output;
      computedAtStart = new Set(call.journal?.computed);
    },
    inspect: (call, label) => {
      facts[label] = readSolveFacts(call, pointers, computedAtStart);
      options.inspect?.(call, label);
    },
  });
  return { facts, differences };
}

/**
 * Write observed values to a scratch file when `FULL_WALK_DUMP` names one, so that a builder can
 * read the present values before pinning them; a run without the variable writes nothing.
 * @param name - Key of the record in the file
 * @param value - Observed value
 */
export function dumpObserved(name: string, value: unknown): void {
  const file = process.env.FULL_WALK_DUMP;
  if (!file) return;
  writeFileSync(file, `${JSON.stringify({ name, value })}\n`, { flag: 'a' });
}
