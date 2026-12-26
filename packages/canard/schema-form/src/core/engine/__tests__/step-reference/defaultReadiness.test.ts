import { expect, it } from 'vitest';

import { defaultReadinessCases } from './fixtures/defaultReadinessCases';
import { step } from './step';

it.each(defaultReadinessCases.flat())(
  '$title',
  ({ schema, load, write, output }) => {
    const loaded = step(schema, undefined, { kind: 'load', value: load ?? {} });
    expect(loaded.error).toBeUndefined();
    const result = write ? step(schema, loaded.state, write) : loaded;
    expect(result.error).toBeUndefined();
    expect(result.readings.get('')?.output).toEqual(output);
  },
);
