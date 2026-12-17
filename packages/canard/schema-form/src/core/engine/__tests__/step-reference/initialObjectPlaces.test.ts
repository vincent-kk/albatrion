import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { play } from './play';
import { step } from './step';

/** The proof witness: the handler always proposes the same opaque key. */
const witness = {
  type: 'object',
  properties: {
    t: {
      type: 'number',
      controls: { injectTo: 'v => ({ "../box": { k: 1, extra: 2 } })' },
    },
    box: { type: 'object', properties: { k: { type: 'number' } } },
  },
};

it('reload keeps the opaque key set of the saved object', () => {
  const original = { t: 1, box: { k: 1, extra: 2 } };
  const loaded = play(witness, original);
  expect(loaded.readings.get('')?.output).toEqual(original);
  const written = step(witness, loaded.state, {
    path: '/box',
    value: { k: 1 },
  });
  const saved = { t: 1, box: { k: 1 } };
  expect(written.readings.get('')?.output).toEqual(saved);
  const reloaded = play(witness, saved);
  expect(reloaded.error).toBeUndefined();
  expect(reloaded.calls.map(({ path, value }) => [path, value])).toEqual([
    ['/t', 1],
  ]);
  expect(reloaded.readings.get('')?.output).toEqual(saved);
  const changed = step(witness, reloaded.state, { path: '/t', value: 3 });
  expect(changed.readings.get('')?.output).toEqual({
    t: 3,
    box: { k: 1, extra: 2 },
  });
});

it('a handler can create an absent object with opaque keys', () => {
  const loaded = play(witness, {});
  expect(loaded.error).toBeUndefined();
  expect(loaded.readings.get('')?.output).toEqual({ box: { k: 1, extra: 2 } });
});

it('an object default installs opaque keys only when the container is absent', () => {
  const schema = {
    type: 'object',
    properties: {
      box: { ...witness.properties.box, default: { k: 1, extra: 2 } },
      t: {
        type: JSON_VALUE_TYPES,
        controls: {
          injectTo: 'v => ({ "../box": { k: 9, extra: 8, other: 4 } })',
        },
      },
    },
  };
  expect(play(schema, {}).readings.get('/box')?.output).toEqual({
    k: 1,
    extra: 2,
  });
  expect(play(schema, { box: {} }).readings.get('/box')?.output).toEqual({
    k: 1,
  });
  expect(
    play(schema, { box: { extra: undefined } }).readings.get('/box')?.output,
  ).toEqual({ k: 1, extra: 2 });
});

it('nested whole writes fill declared holes while retaining opaque key sets', () => {
  const schema = {
    type: 'object',
    properties: {
      t: {
        type: JSON_VALUE_TYPES,
        controls: {
          injectTo:
            'v => ({ "../box": { k: 7, extra: { keep: 9, added: 8 }, other: 4 } })',
        },
      },
      box: witness.properties.box,
    },
  };
  const loaded = play(schema, {
    box: { extra: { keep: 2, empty: undefined } },
  });
  expect(loaded.readings.get('/box')?.output).toEqual({
    k: 7,
    extra: { keep: 2, empty: undefined },
  });
});

it('an enclosing formula respects the opaque key set installed by a child default', () => {
  const schema = {
    type: 'object',
    properties: {
      frame: {
        controls: {
          derived: '({ box: ../go === true ? { k: 9, extra: 2 } : {} })',
        },
        properties: {
          box: { ...witness.properties.box, default: { k: 1 } },
        },
      },
      go: { type: JSON_VALUE_TYPES, default: true },
    },
  };
  const loaded = play(schema, {});
  expect(loaded.error).toBeUndefined();
  expect(loaded.readings.get('')?.output).toEqual({
    frame: { box: { k: 1 } },
    go: true,
  });
});

it('a load injection to an opaque key discards its declared write too', () => {
  const schema = {
    type: 'object',
    properties: {
      t: {
        type: JSON_VALUE_TYPES,
        controls: { injectTo: 'v => ({ "/box/extra": 2, "/box/k": 1 })' },
      },
      box: witness.properties.box,
    },
  };
  const loaded = play(schema, { box: {} });
  expect(loaded.error).toBeUndefined();
  expect(loaded.readings.get('')?.output).toEqual({});
  expect(loaded.failures).toMatchObject([
    {
      code: FormErrorCode.InjectTargetMissing,
      origin: 'load',
      path: '/box/extra',
      details: { cause: '/box/extra', sourcePath: '/t' },
    },
  ]);
});
