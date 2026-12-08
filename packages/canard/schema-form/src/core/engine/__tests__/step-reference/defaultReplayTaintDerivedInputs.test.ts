import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { createTaintJudge } from './fixtures/defaultReplay/createTaintJudge';

it('allows an authored formula to receive the model object it reads from another field', async () => {
  const current = await buildDefaultReplay('current');
  const result = current({
    schema: {
      type: 'object',
      properties: {
        source: { type: 'object', properties: { n: { type: 'number' } } },
        formula: { type: 'number', controls: { derived: '@.measure(../source)' } },
      },
    },
    value: { source: { n: 3 } },
    context: { measure: (input: { n: number }) => input.n },
  }, undefined, { taint: true });
  expect(result.output).toStrictEqual({ source: { n: 3 }, formula: 3 });
  expect(result.taint?.filter(({ holder }) => holder.startsWith("handler "))).toStrictEqual([]);
}, 100_000);

it('reports a handler that receives the internal derived key inputs array itself', () => {
  const judge = createTaintJudge({ schema: { type: 'object' }, value: {} });
  const inputs = [{ n: 3 }];
  judge.internals.push(['solved', { register: { key: { declaration: '/formula', inputs } } }]);
  judge.handlerCall([inputs]);
  judge.check();
  expect(judge.crossings).toStrictEqual([
    { step: 0, holder: 'handler 0.0', origin: 'step 0 solved.register.key.inputs' },
  ]);
});

it('reports a handler that receives the internal derived key object itself', () => {
  const judge = createTaintJudge({ schema: { type: 'object' }, value: {} });
  const derivedKey = { declaration: '/formula', inputs: [{ n: 3 }] };
  judge.internals.push(['solved', { memory: { derivedKey } }]);
  judge.handlerCall([derivedKey]);
  judge.check();
  expect(judge.crossings).toStrictEqual([
    { step: 0, holder: 'handler 0.0', origin: 'step 0 solved.memory.derivedKey' },
  ]);
});
