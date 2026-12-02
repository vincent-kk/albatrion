import { expect, it } from 'vitest';

import { compareStrategyHistory } from './fixtures/strategy/compareStrategyHistory';
import { replayReferenceStrategy } from './fixtures/strategy/replayReferenceStrategy';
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

it.each([
  {
    mode: 'merge',
    write: { path: '', value: { p: { j: 2 } }, merge: true } as const,
    expected: { k: 1, j: 2 },
  },
  {
    mode: 'whole replacement',
    write: { path: '', value: { show: false, p: { j: 2 } } },
    expected: { j: 2 },
  },
])(
  'observes an inactive terminal payload before and after a parent $mode',
  ({ mode, write, expected }) => {
    const form: StrategyHistory = {
      name: 'inactive terminal payload after parent ' + mode,
      schema: {
        type: 'object',
        properties: {
          show: flag,
          p: {
            type: 'object',
            controls: { active: '/show' },
            options: { terminal: true },
            properties: { k: { type: 'number' } },
          },
        },
      },
      data: { show: true, p: { k: 1 } },
      operations: [
        { path: '/show', value: false },
        write,
        { path: '/show', value: true },
      ],
      boundaries: 4,
    };
    const reference = replayReferenceStrategy(form, 'selected');
    expect(reference[1].final.readings.get('/p')).toMatchObject({
      isLive: false,
      keptSource: { k: 1 },
    });
    expect(reference[2].final.readings.get('/p')).toMatchObject({
      isLive: false,
      keptSource: expected,
    });
    expect(reference[3].final.readings.get('/p')?.value).toEqual(expected);
    const observed = compareStrategyHistory(form, 'selected');
    expect(observed.referenceCount).toBe(form.boundaries);
    expect(observed.comparedCount).toBe(form.boundaries);
    expect(observed.differences).toEqual([]);
  },
);
