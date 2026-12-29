import { afterEach, expect, it } from 'vitest';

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

/** Methods that go over a list to compare or to search. */
const SEARCHES = ['includes', 'some', 'every'] as const;
const originals = SEARCHES.map((name) => [name, Array.prototype[name]] as const);
const restore = () => {
  for (const [name, original] of originals)
    Object.defineProperty(Array.prototype, name, {
      value: original,
      configurable: true,
      writable: true,
    });
};
afterEach(restore);

/** Count the searches through lists while a form of `length` definitions is compiled. */
function countSearches(make: (length: number) => object, length: number): number {
  const input = buildGraphInput(
    blueprint({
      type: 'object',
      properties: { p: { $ref: '#/$defs/D0' } },
      $defs: make(length),
    } as AuthoredSchema),
  );
  let count = 0;
  for (const [name, original] of originals)
    Object.defineProperty(Array.prototype, name, {
      configurable: true,
      writable: true,
      value(this: unknown[], ...args: unknown[]) {
        count++;
        return Reflect.apply(original, this, args);
      },
    });
  try {
    expect(typeof compileGraph(input)).not.toBe('string');
  } finally {
    restore();
  }
  return count;
}

it.each(Object.entries(FAMILIES))(
  'binds the ways to a condition for a cost that follows their number: %s',
  (_, make) => {
    // Two more definitions make four times the ways.
    const [few, more, many] = [6, 8, 10].map((length) => countSearches(make, length));
    expect(more / few).toBeLessThan(6);
    expect(many / more).toBeLessThan(6);
  },
);
