import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { replayInputs } from './fixtures/replayInputs';
import { active, list, number, object } from './fixtures/schemaPieces';

/** Every value is the answer of the Lean model. */
describe('the rows of a list that shows with the value it is given', () => {
  it('show what the input gave where one condition turns their type in the same step', () => {
    const schema = object(
      { a: number },
      {
        allOf: [
          { properties: { p: { ...list(number), ...active('/a === 1') } } },
          { properties: { p: { items: { properties: { y: number } } } } },
        ],
      },
    ) as AuthoredSchema;
    const { outputs } = replayInputs(schema, { a: 0 }, [
      { merge: { p: [1, 2], a: 1 } },
      { set: ['/a', 0] },
      { set: ['/a', 1] },
    ]);
    expect(outputs.slice(1)).toEqual([
      { a: 1, p: [1, 2] },
      { a: 0 },
      { a: 1, p: [1, 2] },
    ]);
  });
});
