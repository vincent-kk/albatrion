import { it, vi } from 'vitest';

import { compareSelectedFieldHistory } from '../../__tests__/fixtures/compareSelectedFieldHistory';
import { namedAlternatives } from '../../__tests__/fixtures/namedAlternatives';
import * as layout from '../utils/graph/settleLayout';

it('finishes discovery when two named alternatives admit conflicting item kinds', () => {
  const settle = layout.settleLayout;
  let passes = 0;
  const guard = vi
    .spyOn(layout, 'settleLayout')
    .mockImplementation((...args) => {
      if (++passes > 200) throw Error('Discovery repeated over 200 layouts');
      return settle(...args);
    });
  try {
    compareSelectedFieldHistory(
      namedAlternatives(
        {
          type: ['array', 'string'],
          allOf: [
            { controls: { active: 'true' }, items: { type: 'string' } },
            { controls: { active: 'false' }, items: { type: 'number' } },
          ],
        },
        {
          type: ['array', 'number'],
          allOf: [
            { controls: { active: 'false' }, items: { type: 'string' } },
            { controls: { active: 'true' }, items: { type: 'number' } },
          ],
        },
      ),
      [{ kind: 'load', value: { a: true, b: true, shared: ['7'] } }],
    );
  } finally {
    guard.mockRestore();
  }
});
