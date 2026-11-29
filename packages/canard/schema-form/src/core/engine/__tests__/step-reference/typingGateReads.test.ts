import { expect, it } from 'vitest';

import { step } from './step';
import type { Schema } from './types';

it('types its directly read source while using typed readings at other paths', () => {
  const schema: Schema = {
    properties: {
      p: { type: ['string', 'number'] },
      toggle: { type: 'boolean' },
      receipt: { controls: { active: 'typeof ../p === "number"' } },
    },
    allOf: [
      {
        controls: { active: 'typeof ./p === "string" && ./toggle === true' },
        properties: { p: { type: 'number' } },
      },
    ],
  };
  const result = step(schema, undefined, {
    kind: 'load',
    value: { p: '2', toggle: 'true', receipt: 'visible' },
  });
  expect(result.error).toBeUndefined();
  expect(result.readings.get('/p')).toMatchObject({
    keptSource: '2',
    output: 2,
    types: ['number'],
  });
  expect(result.readings.get('/receipt')?.output).toBe('visible');
});

it('keeps the typed read of the target through its ancestor object', () => {
  const schema: Schema = {
    properties: {
      box: {
        properties: { p: { type: ['string', 'number'] } },
        allOf: [
          {
            controls: { active: 'typeof (../box)?.p === "string"' },
            properties: { p: { type: 'number' } },
          },
        ],
      },
    },
  };
  const result = step(schema, undefined, {
    kind: 'load',
    value: { box: { p: '2' } },
  });
  expect(result.error?.kind).toBe('solve');
});

it('can change the output when a fresh load loses the stored union source', () => {
  const schema: Schema = {
    properties: { p: { type: ['string', 'number'] } },
    allOf: [
      {
        if: { properties: { p: { const: '2' } } },
        then: { properties: { p: { type: 'number' } } },
        else: { properties: { p: { type: 'string' } } },
      },
    ],
  };
  const live = step(schema, undefined, { kind: 'load', value: { p: '2' } });
  const reload = step(schema, undefined, {
    kind: 'load',
    value: live.readings.get('')?.output,
  });
  const restored = step(schema, undefined, {
    kind: 'load',
    value: { p: live.readings.get('/p')?.keptSource },
  });
  expect([live.error, reload.error, restored.error]).toEqual([
    undefined,
    undefined,
    undefined,
  ]);
  expect(live.readings.get('/p')?.output).toBe(2);
  expect(reload.readings.get('/p')?.output).toBe('2');
  expect(restored.readings.get('/p')?.output).toBe(2);
});
