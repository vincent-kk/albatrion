import { it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { compareDefaultReplay } from './fixtures/defaultReplay/compareDefaultReplay';
import { replayCorpus } from './fixtures/defaultReplay/replayCorpus';

let builders: Promise<[Awaited<ReturnType<typeof buildDefaultReplay>>, Awaited<ReturnType<typeof buildDefaultReplay>>]> | undefined;

it.each(replayCorpus.reachedView)('replays %s', async (name, scene) => {
  const [frozen, current] = await (builders ??= Promise.all([
    buildDefaultReplay('frozen'), buildDefaultReplay('current'),
  ]));
  const expected = frozen(scene);
  compareDefaultReplay(current(scene), expected, name);
}, 60_000);
