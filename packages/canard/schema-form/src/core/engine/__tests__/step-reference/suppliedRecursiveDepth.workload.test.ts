import { expect, it } from 'vitest';

import { play } from './play';
import type { Schema } from './types';

/**
 * The reference follows supplied recursive input at the engine's depth limit and one level past it without
 * overflowing the call stack. It does not model the depth refusal of `RECURSIVE_SHAPE_DIVERGED`, a known limit of the
 * engine that `engine-readings/recursiveLoadDepth.limits.test.ts` reads, so both depths read back the whole input.
 */
it.each([512, 513])(
  'plays supplied recursive input whose innermost list is %i fields deep and reads it back',
  (depth) => {
    const schema = {
      type: 'object',
      $defs: { list: { type: 'array', items: { $ref: '#/$defs/list' } } },
      properties: { list: { $ref: '#/$defs/list' } },
    };
    let list: unknown[] = [];
    for (let level = 1; level < depth; level++) list = [list];
    const input: Schema = { list };
    const result = play(schema, input);
    expect(result.error).toBeUndefined();
    expect(result.readings.get('')?.output).toEqual(input);
  },
  480_000,
);
