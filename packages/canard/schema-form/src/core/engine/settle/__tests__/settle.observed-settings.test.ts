import { expect, it } from 'vitest';

import { step } from '../../__tests__/step-reference/step';
import type { Schema } from '../../__tests__/step-reference/types';
import { compareSelectedFieldHistory } from './fixtures/compareSelectedFieldHistory';

it('compares selected projection, departure, derived and presentation settings', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      x: {
        type: 'string',
        title: 'Input',
        options: { omitEmpty: false },
        controls: { inactiveValue: 'bye' },
      },
      d: { type: 'string', controls: { derived: '../x' } },
    },
  };
  const load = { kind: 'load', value: { x: '' } } as const;
  const result = step(schema, undefined, load);
  const reading = result.readings.get('/x');
  if (!reading) throw Error('Missing input at /x');
  expect(reading.omitEmpty).toBe(false);
  expect(reading.omitTrailingEmpty ?? false).toBe(false);
  expect(
    result.state.departureSettings?.get(reading.instance)?.inactiveValue,
  ).toBe('bye');
  expect(
    result.state.committedCallbacks?.schemas.get('/x')?.jsonSchema,
  ).toHaveProperty('title', 'Input');
  compareSelectedFieldHistory(schema, [load]);
});

it('compares the stored array source through its selected layout', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      p: {
        type: ['object', 'array'],
        properties: { x: { type: 'number' } },
        items: { type: 'number' },
      },
    },
  };
  const load = { kind: 'load', value: { p: [1, 'bad'] } } as const;
  const result = step(schema, undefined, load);
  expect(result.readings.get('/p')?.keptSource).toStrictEqual([1, 'bad']);
  expect(result.readings.get('/p')?.output).toStrictEqual([1, null]);
  compareSelectedFieldHistory(schema, [load]);
});

it('compares callback facets at the last commit after a failed first solve', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      force: { type: 'boolean' },
      loop: { type: 'boolean' },
      p: { type: 'object', properties: { x: { type: 'number' } } },
    },
    allOf: [
      {
        controls: { active: './force || (./loop && ./p/x === 2)' },
        properties: { p: { title: 'Opaque', options: { terminal: true } } },
      },
    ],
  };
  const load = {
    kind: 'load',
    value: { force: true, loop: true, p: { x: '2' } },
  } as const;
  const failed = { path: '/force', value: false };
  const initial = step(schema, undefined, load);
  const result = step(schema, initial.state, failed);
  expect(result.error?.kind).toBe('solve');
  expect(
    result.state.committedCallbacks?.schemas.get('/p')?.jsonSchema,
  ).toHaveProperty('title', 'Opaque');
  compareSelectedFieldHistory(schema, [load, failed]);
});
