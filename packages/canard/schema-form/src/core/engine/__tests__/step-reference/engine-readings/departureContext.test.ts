import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { setContext } from '@/schema-form/core/surface';
import type { JSONSchema } from '@/schema-form/types';

import { step } from '../step';

it('evaluates resetInteraction with final form context through authored dependencies', () => {
  const observed: unknown[][] = [];
  const context = (phase: string) => ({
    note: (...inputs: unknown[]) => {
      observed.push([phase, ...inputs]);
      return phase === 'current';
    },
  });
  const previous = context('preceding');
  const current = context('current');
  const schema = {
    type: 'object',
    properties: {
      value: {
        type: 'string',
        controls: { resetInteraction: '@.note()' },
      },
    },
  } satisfies JSONSchema;
  const input = { value: 'held' };
  const { root, reports } = startSceneRun({ schema, context: previous }, input);
  setContext(root, current);
  expect(reports).toEqual([]);
  const engine = observed.splice(0);
  expect(engine).toEqual([['preceding'], ['current']]);
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: input,
    context: previous,
  });
  const settled = step(schema, loaded.state, {
    kind: 'context',
    value: current,
  });
  expect(observed).toEqual(engine);
  expect(settled.interactionResets).toEqual([
    loaded.readings.get('/value')?.instance,
  ]);
});
