import { expect, it } from 'vitest';

import {
  activeAlternatives,
  discriminatedBranches,
  plainBranches,
} from './branchSelectors';
import { play } from './play';

it('does not select shared declarations from a plain oneOf by matching a const', () => {
  const result = play(plainBranches, { tag: 'left' });
  expect(result.readings.get('')?.output).toEqual({
    tag: 'left',
    left: 'L',
    right: 'R',
  });
});

it('attaches only the declared branch of an explicit discriminator', () => {
  const result = play(discriminatedBranches, { tag: 'right' });
  expect(result.readings.get('')?.output).toEqual({
    tag: 'right',
    shared: 'right',
    right: 'R',
  });
});

it('lets independently satisfied anyOf branches attach together', () => {
  const result = play(activeAlternatives, { enabled: true });
  expect(result.readings.get('')?.output).toEqual({
    enabled: true,
    left: 'L',
    right: 'R',
  });
});
