import { expect, it } from 'vitest';

import { getDefaultReplays } from './fixtures/defaultReplay/getDefaultReplays';
import { replayCorpus } from './fixtures/defaultReplay/replayCorpus';

it('replays record formula throws without a held key and recovers between unrelated edits', async () => {
  const observed = await getDefaultReplays(replayCorpus.borrowedFormulas.retry, 'record formula retry');
  expect(observed.thrown).toBeDefined();
  expect(observed.operationErrors[4]).toBeDefined();
  expect(observed.outputs[3]).toHaveProperty('rows.0.result', 4);
  expect(observed.outputs.at(-1)).toHaveProperty('rows.0.result', 6);
}, 60_000);

it('evaluates only the edited record formula, as in the frozen engine', async () => {
  const observed = await getDefaultReplays(replayCorpus.borrowedFormulas.control, 'record formula control');
  expect(observed.formulaCalls?.slice(1)).toEqual([['/rows/1/result'], []]);
}, 60_000);
