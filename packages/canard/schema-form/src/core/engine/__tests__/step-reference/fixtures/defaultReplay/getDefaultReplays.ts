import { expect } from 'vitest';

import { buildDefaultReplay } from './buildDefaultReplay';
import { compareDefaultReplay } from './compareDefaultReplay';
import type { ReplayScene } from './types';

let mounted: ReturnType<typeof buildPair> | undefined;

/** Compile each source graph once per test module. */
function buildPair() {
  return Promise.all([
    buildDefaultReplay('current'),
    buildDefaultReplay('frozen'),
  ]);
}

/**
 * Load one schema in both engines and assert every trace frame.
 * @param scene - Schema and supplied load for both mounts
 * @param label - Name used to locate a channel mismatch
 * @returns The current observations for independent scene assertions
 */
export async function getDefaultReplays(scene: ReplayScene, label: string) {
  const [current, frozen] = await (mounted ??= buildPair());
  const observed = current(scene);
  const expected = frozen(scene);
  compareDefaultReplay(observed, expected, label);
  if (scene.observeFormulaCalls)
    expect(observed.formulaCalls, `${label}: evaluated formulas`).toEqual(expected.formulaCalls);
  return observed;
}
