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

it('reports inputs from an evaluation even when an internal property is named key', () => {
  const judge = createTaintJudge({ schema: { type: 'object' }, value: {} });
  const input = { n: 3 };
  const decoy = { n: 4 };
  judge.internals.push(['solved', { evaluation: { inputs: [input], key: { inputs: [decoy] } } }]);
  judge.handlerCall([input, decoy]);
  judge.check();
  expect(judge.crossings).toStrictEqual([
    { step: 0, holder: 'handler 0.0', origin: 'step 0 solved.evaluation.inputs.0' },
    { step: 0, holder: 'handler 0.1', origin: 'step 0 solved.evaluation.key.inputs.0' },
  ]);
});

it('reports the internal list itself when its produced model element also reaches a handler', () => {
  const judge = createTaintJudge({ schema: { type: 'object' }, value: {} });
  const input = { n: 3 };
  const compoundReadAuthority = { declaration: '/formula', inputs: [input] };
  const other = [input];
  judge.modelValue('assembleObjectValue', input);
  judge.internals.push(['solved', { cell: { compoundReadAuthority }, other }]);
  judge.handlerCall([input, other]);
  judge.check();
  expect(judge.crossings).toStrictEqual([
    { step: 0, holder: 'handler 0.1', origin: 'step 0 solved.other' },
  ]);
});
