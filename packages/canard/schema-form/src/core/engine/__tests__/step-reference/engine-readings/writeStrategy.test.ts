import { expect, it } from 'vitest';

import { compareStrategyHistory } from './fixtures/strategy/compareStrategyHistory';
import { flag } from './fixtures/strategy/strategySchemas';
import { terminalChildOpening } from './fixtures/strategy/terminalChildOpening';
import type { StrategyHistory } from './fixtures/strategy/types';

it('matches every reading when an opening admits an opaque child', () => {
  const { comparedCount, differences, referenceCount } = compareStrategyHistory(
    terminalChildOpening,
    'selected',
  );

  expect(referenceCount).toBe(terminalChildOpening.boundaries);
  expect(comparedCount).toBe(referenceCount);
  expect(differences).toEqual([]);
});

it.each([true, false])(
  'admits a never-held source with terminal selected %s',
  (terminal) => {
    const form: StrategyHistory = {
      name: 'never-held source admitted with terminal ' + terminal,
      schema: {
        type: 'object',
        properties: {
          show: flag,
          terminal: flag,
          p: {
            type: 'object',
            controls: { active: '/show' },
            properties: { x: { type: 'string' } },
            allOf: [
              {
                controls: { active: '/terminal' },
                options: { terminal: true },
              },
            ],
          },
        },
      },
      data: { show: false, terminal },
      operations: [
        { path: '', value: { show: false, terminal, p: { x: 'a' } } },
        { path: '/show', value: true },
      ],
      boundaries: 3,
    };
    const observed = compareStrategyHistory(form, 'selected');
    expect(observed.referenceCount).toBe(form.boundaries);
    expect(observed.comparedCount).toBe(form.boundaries);
    expect(observed.differences).toEqual([]);
  },
);
