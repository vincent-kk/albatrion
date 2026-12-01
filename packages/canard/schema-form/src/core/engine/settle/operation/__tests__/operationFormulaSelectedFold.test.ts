import { it } from 'vitest';

import { compareSelectedFieldHistory } from '../../__tests__/fixtures/compareSelectedFieldHistory';

it('keeps supplied item input when a formula selects its fold', () => {
  compareSelectedFieldHistory(
    {
      type: 'object',
      properties: {
        a: { type: 'boolean', controls: { derived: "../list/0 !== '1'" } },
        list: {
          type: 'array',
          allOf: [
            { controls: { active: '../a' }, items: { type: 'string' } },
            { controls: { active: '!../a' }, items: { type: 'number' } },
          ],
        },
      },
    },
    [{ kind: 'load', value: { list: ['1'] } }],
  );
});
