import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import {
  terminalContainers,
  terminalWriteForm,
} from './fixtures/terminalContainers';
import { step } from './step';

it.each(terminalContainers)(
  'keeps a terminal $name whole through load, write and subtree reset',
  ({ field, child, initial, replacement }) => {
    const schema = terminalWriteForm(field, child);
    const loaded = step(schema, undefined, {
      kind: 'load',
      value: { field: initial, sibling: 1, trigger: false },
    });
    const target = '/field/' + child;
    expect(loaded.readings.get('/field')).toMatchObject({
      keptSource: initial,
      value: initial,
      output: initial,
    });
    expect(loaded.readings.get('')?.output).toEqual({
      field: initial,
      sibling: 1,
      trigger: false,
    });
    expect([...loaded.readings.keys()]).toEqual([
      '',
      '/field',
      '/sibling',
      '/trigger',
    ]);
    const below = step(schema, loaded.state, { path: target, value: 11 });
    expect(below.state).toEqual(loaded.state);

    const whole = step(schema, below.state, {
      path: '/field',
      value: replacement,
    });
    expect(whole.readings.get('/field')?.output).toEqual(replacement);
    const resetWhole = step(schema, whole.state, {
      kind: 'reset',
      path: '/field',
    });
    expect(resetWhole.readings.get('/field')?.output).toEqual(initial);

    const written = step(schema, resetWhole.state, {
      path: '',
      value: { field: replacement },
      merge: true,
    });
    expect(written.readings.get('/field')?.keptSource).toEqual(replacement);
    expect(written.readings.get('')?.output).toEqual({
      field: replacement,
      sibling: 1,
      trigger: false,
    });

    const injected = step(schema, written.state, {
      path: '/trigger',
      value: true,
    });
    expect(injected.readings.get('')?.output).toEqual({
      field: replacement,
      sibling: 1,
      trigger: true,
    });
    expect(injected.failures).toHaveLength(1);
    expect(injected.failures?.[0]).toMatchObject({
      level: 'error',
      code: FormErrorCode.InjectTargetMissing,
      origin: 'write',
      path: target,
      details: { cause: target, sourcePath: '/trigger' },
    });

    const reset = step(schema, injected.state, {
      kind: 'reset',
      path: '/field',
    });
    expect(reset.readings.get('/field')?.keptSource).toEqual(initial);
    expect(reset.readings.get('')?.output).toEqual({
      field: initial,
      sibling: 1,
      trigger: true,
    });
    expect(reset.readings.has(target)).toBe(false);
  },
);

it('applies an unguarded terminal option during template construction', () => {
  const schema = {
    type: 'object',
    properties: { currency: { type: 'number', default: 5 } },
    allOf: [{ options: { terminal: true } }],
  };
  const result = step(schema, undefined, {
    kind: 'load',
    value: { currency: '2' },
  });
  expect(result.readings.get('')?.output).toEqual({ currency: '2' });
  expect(result.readings.has('/currency')).toBe(false);
});

it.each(terminalContainers)(
  'protects the supplied terminal $name from a whole default or injection in a load',
  ({ field, replacement, supplied }) => {
    const schema = {
      type: 'object',
      properties: {
        field: { ...field, default: replacement },
        trigger: {
          type: 'boolean',
          controls: { injectTo: () => ({ '/field': replacement }) },
        },
      },
    };
    const loaded = step(schema, undefined, {
      kind: 'load',
      value: { field: supplied, trigger: true },
    });
    expect(loaded.readings.get('/field')?.keptSource).toEqual(supplied);
    expect(loaded.readings.get('')?.output).toEqual({
      field: supplied,
      trigger: true,
    });
    const empty = step(schema, undefined, {
      kind: 'load',
      value: { trigger: true },
    });
    expect(empty.readings.get('/field')?.keptSource).toEqual(replacement);
    expect(empty.failures).toBeUndefined();
  },
);
