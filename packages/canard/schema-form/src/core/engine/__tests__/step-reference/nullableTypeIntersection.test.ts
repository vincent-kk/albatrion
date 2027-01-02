import { expect, it } from 'vitest';

import { play } from './play';

it.each([true, false])(
  'intersects nullable declarations before projecting null (nullable keyword: %s)',
  (usesNullable) => {
    const loaded = play(
      {
        type: 'object',
        allOf: [
          {
            properties: {
              value: usesNullable
                ? { type: 'string', nullable: true }
                : { type: ['string', 'null'] },
            },
          },
          {
            properties: {
              value: usesNullable
                ? { type: 'number', nullable: true }
                : { type: ['number', 'null'] },
            },
          },
          { properties: { value: { nullable: true } } },
        ],
      },
      { value: null },
    );
    const reading = loaded.readings.get('/value');
    expect(reading).toMatchObject({ types: ['null'], output: null });
    expect(reading?.hasTypeConflict).toBeUndefined();
  },
);
