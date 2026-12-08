import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { createTaintJudge } from './fixtures/defaultReplay/createTaintJudge';
import type { ReplayScene } from './fixtures/defaultReplay/types';

/** The next occurrence materializes the recursively authored blueprint lazily. */
const recursive: ReplayScene = {
  schema: {
    type: 'object',
    $defs: { link: { type: 'object', properties: {
      depth: { type: 'number' },
      next: { $ref: '#/$defs/link', controls: { active: '../depth > 0' } },
    } } },
    properties: { head: { $ref: '#/$defs/link' } },
  },
  value: { head: { depth: 1, next: { depth: 1 } } },
};

it.each(['current', 'frozen'] as const)('admits the %s empty binding context read by nodes and expressions', async (variant) => {
  const run = await buildDefaultReplay(variant);
  const scene: ReplayScene = {
    schema: { type: 'object', properties: { x: { type: 'number', controls: { active: '@.show' } } } },
    value: { x: 1 },
    operations: [{ kind: 'context', value: {} }, { kind: 'context', value: { show: true } }],
  };
  const trace = run(scene, undefined, { taint: true });
  expect(trace.taint?.filter(({ origin }) => origin.endsWith('solved.context'))).toStrictEqual([]);
  expect(trace.contextMismatches).toStrictEqual([]);
  expect(trace.output).toStrictEqual({ x: 1 });
}, 90_000);

it('admits the authored blueprint supplied to a holder after lazy materialization', async () => {
  const run = await buildDefaultReplay('current');
  const trace = run(recursive, undefined, { taint: true });
  expect(trace.output).toStrictEqual(recursive.value);
  expect(trace.taint?.filter(({ holder }) => holder.endsWith(' __blueprintNode__'))).toStrictEqual([]);
});

it('reports unregistered objects in context and blueprint receiver slots', () => {
  const judge = createTaintJudge({ schema: { type: 'object' }, value: {} });
  const context = {};
  const template = { declarations: [] };
  class Recipient {
    path = '/target';
    __runtime__ = { context };
    __blueprintNode__ = template;
    subscribe() {}
  }
  judge.created(new Recipient());
  judge.internals.push(['solved', { context, template }]);
  judge.check();
  expect(judge.crossings).toStrictEqual([
    { step: 0, holder: 'node /target __runtime__.context', origin: 'step 0 solved.context' },
    { step: 0, holder: 'node /target __blueprintNode__', origin: 'step 0 solved.template' },
  ]);
});
