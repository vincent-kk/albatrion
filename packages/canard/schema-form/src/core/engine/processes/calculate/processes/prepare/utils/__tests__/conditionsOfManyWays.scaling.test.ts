import { expect, it } from 'vitest';

import { countListSteps } from '../../../../../../__tests__/fixtures/countListSteps';
import { blueprint } from '../../../../../compile';
import { buildGraphInput } from '../buildGraphInput';
import { compileGraph } from '../compileGraph';

type AuthoredSchema = Parameters<typeof blueprint>[0];

const number = { type: 'number' };
/** Definitions in a row, each bringing the next one under two or more conditions; the ways to the last one multiply. */
const FAMILIES: Readonly<Record<string, (length: number) => object>> = {
  'conditions on one property name': (length) => chain(length, () => 'k'),
  'conditions on a property of each level': (length) =>
    chain(length, (at) => `k${at}`),
};
const chain = (length: number, name: (at: number) => string) =>
  Object.fromEntries(
    Array.from({ length }, (_, at) => [
      `D${at}`,
      {
        type: 'object',
        properties: { [name(at)]: number, [`f${at}`]: { ...number, default: at } },
        ...(at + 1 < length && {
          allOf: [1, 2].map((value) => ({
            $ref: `#/$defs/D${at + 1}`,
            controls: { active: `./${name(at)} === ${value}` },
          })),
        }),
      },
    ]),
  );

/** Count what searches through lists look at while a form of `length` definitions is compiled. */
function countSteps(make: (length: number) => object, length: number): number {
  const input = buildGraphInput(
    blueprint({
      type: 'object',
      properties: { p: { $ref: '#/$defs/D0' } },
      $defs: make(length),
    } as AuthoredSchema),
  );
  return countListSteps(() => {
    expect(typeof compileGraph(input)).not.toBe('string');
  });
}

it.each(Object.entries(FAMILIES))(
  'binds the ways to a condition for a cost that follows their number: %s',
  (_, make) => {
    const [few, more, many] = [8, 10, 12].map((length) => countSteps(make, length));
    // Two more definitions make four times the ways, and each has two conditions more to be looked at.
    expect(more / few).toBeLessThan(8);
    expect(many / more).toBeLessThan(8);
  },
);
