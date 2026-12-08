import { expect, it } from 'vitest';

import { createTaintJudge } from './fixtures/defaultReplay/createTaintJudge';

it('reports a produced value also used as the engine rank after its first internal reference', () => {
  const judge = createTaintJudge({ schema: { type: 'object' }, value: {} }, true);
  const value = [0, 1];
  judge.modelValue('array producer', value);
  judge.internals.push(['solved', { output: value, __bindings__: { rank: value } }]);
  judge.check();
  expect(judge.modelValueAudit?.containers).toStrictEqual([
    { producer: 'array producer', origin: 'step 0 solved.__bindings__.rank' },
  ]);
});

it('keeps an authored rank property inside a proven model record out of the container audit', () => {
  const judge = createTaintJudge({ schema: { type: 'object' }, value: {} }, true);
  const value = { rank: [0, 1] };
  judge.modelValue('object producer', value);
  judge.internals.push(['solved', { __bindings__: { output: value } }]);
  judge.check();
  expect(judge.modelValueAudit?.containers).toStrictEqual([]);
});
