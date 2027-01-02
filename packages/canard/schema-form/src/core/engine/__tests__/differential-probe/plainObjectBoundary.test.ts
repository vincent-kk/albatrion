import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';

import { step } from '../step-reference/step';
import { createEngine } from './engine/createEngine';
import { runBoundary } from './engine/runBoundary';
import type { ProbeForm } from './types';

/** One value shape and the identity its published reading should have. */
interface ValueCase {
  name: string;
  makeValue: (n: number) => object;
  opaque: boolean;
}

const cases: readonly ValueCase[] = [
  {
    name: 'foreign plain object',
    makeValue: (n) => runInNewContext('({ n })', { n }) as object,
    opaque: false,
  },
  {
    name: 'object below a null-prototype ancestor',
    makeValue: (n) => Object.assign(Object.create(Object.create(null)), { n }),
    opaque: false,
  },
  {
    name: 'object with a custom tag',
    makeValue: (n) => ({ n, [Symbol.toStringTag]: 'Opaque' }),
    opaque: true,
  },
];

it.each(cases)('agrees on $name during load and a whole write', ({
  name,
  makeValue,
  opaque,
}) => {
  const initial = makeValue(1);
  const written = makeValue(2);
  const form: ProbeForm = {
    name,
    schema: { type: 'object' },
    data: { value: initial },
  };
  const load = { kind: 'load', value: form.data } as const;
  const write = { path: '', value: { value: written } };
  const engine = createEngine(form);
  let reference = step(form.schema, undefined, load);
  const expectedLoad = reference.readings.get('')?.output;
  expect(runBoundary(engine, load, true, undefined).exit).toEqual({ threw: false });
  const actualLoad = engine.root.outputValue;
  reference = step(form.schema, reference.state, write);
  const expectedWrite = reference.readings.get('')?.output;
  expect(runBoundary(engine, write, false, actualLoad).exit).toEqual({ threw: false });

  for (const [actual, expected, supplied, n] of [
    [actualLoad, expectedLoad, initial, 1],
    [engine.root.outputValue, expectedWrite, written, 2],
  ] as const) {
    expect(actual).toEqual(expected);
    if (!actual || typeof actual !== 'object' || !expected || typeof expected !== 'object')
      throw new Error('Expected object outputs');
    const referenceValue: unknown = Reflect.get(expected, 'value');
    const publishedValue: unknown = Reflect.get(actual, 'value');
    if (opaque) {
      expect(referenceValue).toBe(supplied);
      expect(publishedValue).toBe(supplied);
    } else {
      expect(referenceValue).not.toBe(supplied);
      expect(publishedValue).not.toBe(supplied);
      expect(publishedValue).toEqual({ n });
    }
  }
});
