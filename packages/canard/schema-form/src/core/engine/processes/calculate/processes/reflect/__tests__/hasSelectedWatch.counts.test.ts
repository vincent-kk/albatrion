import { expect, it, vi } from 'vitest';

import type { FieldNodeRecord } from '../../../../../structures/record';
import { hasSelectedWatch } from '../utils/readings/hasSelectedWatch';

const known = vi.hoisted(() => ({ binding: undefined as unknown }));
vi.mock('../../../structures/binding/utils/readBoundEngine', () => ({
  readBoundEngine: () => ({ binding: known.binding }),
}));

it('reads the declarations that apply at a field once, and those of another list anew', () => {
  for (const count of [16, 64, 256]) {
    let reads = 0;
    const select = (watched: number) =>
      Array.from({ length: count }, (_, at) => ({
        get watch() {
          reads++;
          return at === watched ? {} : undefined;
        },
      }));
    const node = {} as FieldNodeRecord<any>;
    const readings = new Map([[1, { selections: select(-1) }]]);
    known.binding = { refs: new Map([[node, 1]]), readings };
    expect(hasSelectedWatch(node)).toBe(false);
    expect(reads).toBe(count);
    for (let write = 0; write < 3; write++) expect(hasSelectedWatch(node)).toBe(false);
    expect(reads).toBe(count);
    readings.set(1, { selections: select(count - 1) });
    expect(hasSelectedWatch(node)).toBe(true);
  }
});
