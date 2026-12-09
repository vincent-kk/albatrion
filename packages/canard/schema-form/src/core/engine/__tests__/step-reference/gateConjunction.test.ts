import { expect, it } from 'vitest';

import {
  alternativeAdmission,
  nestedConjunction,
  scopedFieldControls,
} from './nestedConjunction';
import { play } from './play';

it.each([
  [true, true, 2],
  [true, false, '2'],
  [false, true, '2'],
] as const)(
  'reads both enclosing conditions before typing a deep property (%s, %s)',
  (enabled, ready, value) => {
    const result = play(nestedConjunction, {
      enabled,
      box: { ready, inner: { value: '2' } },
    });
    expect(result.readings.get('/box/inner/value')).toMatchObject({
      keptSource: '2',
      output: value,
    });
  },
);

it('selects an active declaration even when the original declaration is inactive', () => {
  const result = play(alternativeAdmission, {});
  expect(result.readings.get('/label')).toMatchObject({
    isLive: true,
    output: 'alternative',
  });
});

it.each([
  [true, true],
  [false, false],
])(
  'gates a fields control by its owning declaration (%s)',
  (enabled, isLive) => {
    const result = play(scopedFieldControls, { enabled, box: { label: 'x' } });
    expect(result.readings.get('/box/label')?.isLive).toBe(isLive);
  },
);
