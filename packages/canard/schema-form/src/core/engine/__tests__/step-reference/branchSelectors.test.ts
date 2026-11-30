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

it('matches a discriminator tag with the structural equality in which NaN equals NaN', () => {
  const schema = {
    type: 'object',
    controls: { discriminator: 'kind' },
    properties: { kind: { type: 'number' } },
    oneOf: [
      { properties: { kind: { const: NaN }, nan: { type: 'string' } } },
      { properties: { kind: { enum: [0, 1] }, finite: { type: 'string' } } },
    ],
  };
  const result = play(schema, { kind: NaN, nan: 'shown', finite: 'hidden' });
  expect(result.readings.get('')?.output).toEqual({ kind: NaN, nan: 'shown' });
  expect(
    play(schema, { kind: -0, finite: 'shown' }).readings.get('')?.output,
  ).toEqual({ kind: -0, finite: 'shown' });
});

it('lets independently satisfied anyOf branches attach together', () => {
  const result = play(activeAlternatives, { enabled: true });
  expect(result.readings.get('')?.output).toEqual({
    enabled: true,
    left: 'L',
    right: 'R',
  });
});
