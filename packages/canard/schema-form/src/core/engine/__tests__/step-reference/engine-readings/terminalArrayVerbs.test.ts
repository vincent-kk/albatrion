import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { isArrayNode } from '@/schema-form/core/surface';

import { step } from '../step';
import type { ArrayVerb } from '../types';

it('applies terminal array verbs as whole writes without changing the load snapshot', () => {
  const { root, reports, thrownErrors } = startSceneRun(
    { schema: { type: 'array', options: { terminal: true } } },
    ['a', 'b'],
  );
  if (!isArrayNode(root)) throw new Error('Expected terminal array');

  expect(root.update(0, 'x')).toBe('x');
  expect(root.insert(1, 'i')).toBe(3);
  expect(root.pop()).toBe('b');
  expect(root.push('z')).toBe(3);
  expect(root.remove(0)).toBe('x');
  expect(root.outputValue).toEqual(['i', 'z']);
  expect(root.remove(2)).toBeUndefined();
  expect(root.insert(-1, 'ignored')).toBe(2);
  expect(root.outputValue).toEqual(['i', 'z']);
  expect(root.children).toBeNull();
  expect(root.find('/0')).toBeNull();
  expect(root.defaultValue).toEqual(['a', 'b']);
  root.clear();
  expect(root.outputValue).toEqual([]);
  root.resetSubtree();
  expect(root.outputValue).toEqual(['a', 'b']);
  expect(reports).toEqual([]);
  expect(thrownErrors).toEqual([]);
});

it('routes terminal array verbs through one source and preserves the original reset data', () => {
  const schema = { type: 'array', options: { terminal: true } };
  const path = '';
  const original = ['a', 'b'];
  const cases: { verb: ArrayVerb; output: string[] }[] = [
    {
      verb: { kind: 'updateItem', path, index: 0, value: 'x' },
      output: ['x', 'b'],
    },
    {
      verb: { kind: 'insert', path, index: 1, value: 'i' },
      output: ['x', 'i', 'b'],
    },
    { verb: { kind: 'pop', path }, output: ['x', 'i'] },
    { verb: { kind: 'push', path, value: 'z' }, output: ['x', 'i', 'z'] },
    { verb: { kind: 'remove', path, index: 0 }, output: ['i', 'z'] },
    { verb: { kind: 'remove', path, index: 2 }, output: ['i', 'z'] },
    {
      verb: { kind: 'insert', path, index: -1, value: 'ignored' },
      output: ['i', 'z'],
    },
    { verb: { kind: 'clear', path }, output: [] },
  ];
  let result = step(schema, undefined, { kind: 'load', value: original });
  for (const { verb, output } of cases) {
    result = step(schema, result.state, verb);
    expect(result.state.loadSnapshot).toEqual(original);
    expect([...result.readings.keys()]).toEqual(['']);
    expect(result.readings.get('')?.output).toEqual(output);
  }
  const reset = step(schema, result.state, { kind: 'reset', path });
  expect(reset.readings.get('')?.output).toEqual(original);
});
