import { expect, it } from 'vitest';

import { countListSteps } from '../../../../../../../../../__tests__/fixtures/countListSteps';
import type { ContributionInput } from '../../../../../../../structures/contract/types/graphInput';
import { listTypeSources } from '../listTypeSources';

const contribute = (facts: object = {}): ContributionInput =>
  ({
    role: 'declaration',
    scope: 'node',
    declarationContext: 'declaration',
    admissionOnly: false,
    host: { climbSteps: 0 },
    gates: [],
    ...facts,
  }) as unknown as ContributionInput;

it('lists what gives the settings first, and then the other shapes of the address', () => {
  const [other, facet, copy, inner, fragment] = [
    contribute(),
    contribute(),
    contribute({ admissionOnly: true }),
    contribute({ within: [{}] }),
    contribute({ role: 'overlay', scope: 'fragment' }),
  ];
  expect(
    listTypeSources([other, facet, copy, inner, fragment], [facet]),
  ).toEqual([facet, other]);
  expect(listTypeSources([other, facet], [facet, inner])[0]).toBe(facet);
});

it('looks at each declaration a few times, however many give settings', () => {
  const facets = Array.from({ length: 400 }, () => contribute());
  const steps = countListSteps(() => {
    expect(listTypeSources(facets, facets)).toHaveLength(400);
  });
  expect(steps).toBeLessThan(10 * facets.length);
});
