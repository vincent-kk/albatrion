import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';
import type { HandlerContext } from './types';

it('merges named object keys and replaces arrays by their complete supplied value', () => {
  const schema = {
    properties: {
      box: { properties: { x: {}, y: {} } },
      list: { items: { properties: { x: {}, y: {} } } },
    },
  };
  const result = play(
    schema,
    { box: { x: 1, y: 2 }, list: [{ x: 3, y: 4 }] },
    {
      path: '',
      merge: true,
      value: { box: { x: 5 }, list: [{ x: 6 }] },
    },
  );
  expect(result.readings.get('')?.output).toEqual({
    box: { x: 5, y: 2 },
    list: [{ x: 6 }],
  });
});

it('accepts nullable and field validation keywords while projecting authored empty options', () => {
  const schema = {
    type: 'array',
    options: { omitTrailingEmpty: true },
    minItems: 10,
    items: {
      type: 'string',
      nullable: true,
      minLength: 5,
      options: { omitEmpty: true },
    },
  };
  const result = play(schema, ['a', '', null]);
  expect(result.readings.get('/0')?.types).toEqual(['string', 'null']);
  expect(result.readings.get('/1')).toMatchObject({
    value: '',
    output: undefined,
  });
  expect(result.readings.get('')?.value).toEqual(['a', null, null]);
  expect(result.readings.get('')?.output).toEqual(['a']);
});

it('reads form context and callback data from the same settled layer', () => {
  const schema = {
    properties: {
      key: {
        controls: {
          derived: '@.number',
          injectTo: (value: unknown, input: HandlerContext) => ({
            '../audit': {
              value,
              path: input.dataPath,
              form: input.context,
              root: input.rootValue,
            },
          }),
        },
      },
      audit: {},
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: {},
    context: { number: 2 },
  });
  const initialAudit = {
    value: 2,
    path: '/key',
    form: { number: 2 },
    root: { key: 2 },
  };
  expect(loaded.readings.get('/key')?.output).toBe(2);
  expect(loaded.readings.get('/audit')?.output).toEqual(initialAudit);
  expect(loaded.calls.map(({ path, value }) => [path, value])).toEqual([
    ['/key', 2],
  ]);
  const changed = step(schema, loaded.state, {
    kind: 'context',
    value: { number: 3 },
  });
  expect(changed.readings.get('/key')?.output).toBe(3);
  expect(changed.readings.get('/audit')?.output).toEqual({
    value: 3,
    path: '/key',
    form: { number: 3 },
    root: { key: 3, audit: initialAudit },
  });
  expect(changed.calls.map(({ path }) => path)).toEqual(['/key']);
});

it('resets defaults and attachments only inside the addressed subtree', () => {
  const schema = {
    properties: {
      child: { default: 1, controls: { injectTo: 'v => ({"../audit": v})' } },
      other: { controls: { injectTo: 'v => ({})' } },
      audit: {},
    },
  };
  const edited = play(schema, { other: 2 }, { path: '/other', value: 3 });
  const result = step(schema, edited.state, { kind: 'reset', path: '/child' });
  expect(result.readings.get('')?.output).toEqual({
    child: 1,
    other: 3,
    audit: 1,
  });
  expect(result.calls.map(({ path }) => path)).toEqual(['/child']);
});

it('keeps the committed output options during batch no-op comparison', () => {
  const schema = {
    properties: { open: {}, label: { type: 'string' }, other: {} },
    allOf: [
      {
        controls: { active: './open' },
        properties: { label: { options: { omitEmpty: true } } },
      },
    ],
  };
  const loaded = play(schema, { open: true, label: '', other: 1 });
  const result = step(schema, loaded.state, {
    kind: 'batch',
    writes: [
      { path: '/other', value: 2 },
      { path: '/label', value: undefined },
    ],
  });
  expect(result.readings.get('/label')).toMatchObject({
    keptSource: '',
    output: undefined,
  });
});
