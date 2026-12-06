import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { flagChangeReplayScenes } from './fixtures/defaultReplay/flagChangeReplayScenes';

let variants: Promise<Awaited<ReturnType<typeof buildDefaultReplay>>[]> | undefined;

/**
 * A consumer reads every public flag (isVisible, isPresent, isReadOnly, isDisabled) and the output after each
 * operation; after an operation they equal a fresh mount of the same output (design-s7-u4-flag-changes-final.md).
 */
it.each(flagChangeReplayScenes)('publishes the flags and output of a fresh mount after %s', async (name, scene) => {
  const [frozen, current] = await (variants ??= Promise.all([buildDefaultReplay('frozen'), buildDefaultReplay('current')]));
  for (const [engine, run] of [['base', frozen], ['tip', current]] as const) {
    const replayed = run(scene);
    const fresh = run({ schema: scene.schema, value: replayed.output, operations: [] });
    expect(replayed.flags.at(-1), `${name} · ${engine} flags`).toStrictEqual(fresh.flags.at(-1));
    expect(replayed.output, `${name} · ${engine} output`).toStrictEqual(fresh.output);
  }
}, 60_000);
