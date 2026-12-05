import { expect, it } from 'vitest';

import { isArrayNode } from '@/schema-form/core/surface';

import { createEngine } from '../../differential-probe/engine/createEngine';
import { runBoundary } from '../../differential-probe/engine/runBoundary';
import { step } from '../step';

it('keeps an accepted null on a clear at zero extent', () => {
  const schema = { type: 'array', nullable: true, items: { type: 'number' } };
  const load = { kind: 'load', value: null } as const;
  const engine = createEngine({
    name: 'array clear at zero extent',
    schema,
    data: load.value,
  });
  expect(runBoundary(engine, load, true, undefined).exit).toStrictEqual({
    threw: false,
  });
  if (!isArrayNode(engine.root)) throw Error('Expected an array field');
  expect(engine.root.children).toEqual([]);
  engine.root.clear();
  expect(engine.root.value).toBeNull();
  expect(engine.root.source).toBeNull();

  const before = step(schema, undefined, load);
  const after = step(schema, before.state, { kind: 'clear', path: '' });
  expect(after.readings.get('')).toMatchObject({
    value: engine.root.value,
    output: engine.root.outputValue,
    keptSource: engine.root.source,
  });
  expect(after.state).toStrictEqual(before.state);
});
