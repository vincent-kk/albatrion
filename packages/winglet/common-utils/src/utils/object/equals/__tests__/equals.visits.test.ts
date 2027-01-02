import { expect, it } from 'vitest';

import { equals } from '../equals';
import { stableEquals } from '../utils/stableEquals';

it.each([equals, stableEquals])(
  'reads each ordered pair once across siblings and back edges',
  (compare) => {
    const reads: string[] = [];
    const make = (name: string) => ({
      get self() {
        reads.push(name);
        return this;
      },
    });
    const left = make('left');
    const right = make('right');
    const other = make('other');
    expect(
      compare([left, left, left, left], [right, other, right, other]),
    ).toBe(true);
    expect(reads).toEqual(['left', 'right', 'left', 'other']);
  },
);

it.each([equals, stableEquals])(
  'keeps tag and getter order up to the first mismatch',
  (compare) => {
    const reads: string[] = [];
    const make = (name: string) => ({
      get first() {
        reads.push(name);
        return name;
      },
      get later() {
        throw new Error('unexpected read');
      },
      get [Symbol.toStringTag]() {
        reads.push(name + ' tag');
        return 'Object';
      },
    });
    expect(compare(make('left'), make('right'))).toBe(false);
    expect(reads).toEqual([
      'left tag',
      'right tag',
      'left tag',
      'right tag',
      'left',
      'right',
    ]);
  },
);
