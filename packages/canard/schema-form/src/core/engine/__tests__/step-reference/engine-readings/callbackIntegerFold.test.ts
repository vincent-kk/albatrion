import { expect, it } from 'vitest';

import { createEngine } from '../../differential-probe/engine/createEngine';
import { runBoundary } from '../../differential-probe/engine/runBoundary';
import { step } from '../step';

it('publishes number alone for a declaration that includes integer and number', () => {
  const schema = { type: ['integer', 'number'] };
  const load = { kind: 'load', value: 1.5 } as const;
  const engine = createEngine({
    name: 'integer subsumed by number',
    schema,
    data: load.value,
  });
  expect(runBoundary(engine, load, true, undefined).exit).toStrictEqual({
    threw: false,
  });
  expect(engine.root.value).toBe(1.5);
  expect(engine.root.jsonSchema).toEqual({ type: 'number' });

  const reference = step(schema, undefined, load);
  expect(reference.readings.get('')?.types).toEqual(['number']);
  expect(
    reference.state.committedCallbacks?.schemas.get('')?.jsonSchema,
  ).toEqual(engine.root.jsonSchema);
});
