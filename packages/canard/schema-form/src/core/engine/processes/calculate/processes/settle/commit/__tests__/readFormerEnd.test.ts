import { expect, it } from 'vitest';

import type { FormerOutput } from '../../../../structures/state/types/formerOutput';
import { readFormerEnd } from '../utils/readFormerEnd';

it('counts the empty rows at the end of a former list once, however many ask', () => {
  let reads = 0;
  const rows = new Proxy(['a', '', {}, null, []], {
    get: (target, key, receiver) => {
      reads++;
      return Reflect.get(target, key, receiver);
    },
  });
  const former: FormerOutput = {
    twin: rows,
    places: new Map([[1, 'b']]),
    end: undefined,
  };
  expect(readFormerEnd(former)).toBe(2);
  const first = reads;
  expect(first).toBeGreaterThan(0);
  // A row that is patched later leaves what it held in `places`, so the number stays true.
  former.places!.set(2, {});
  expect(readFormerEnd(former)).toBe(2);
  expect(reads).toBe(first);
});
