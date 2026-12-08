import { expect, it, vi } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { createReplayComparisonTokenProbe } from './fixtures/defaultReplay/createReplayComparisonTokenProbe';

it('reports the private comparator token when a handler receives it from a null array slot', async () => {
  const handler = vi.fn();
  const run = await buildDefaultReplay('current', createReplayComparisonTokenProbe(handler));
  const result = run({
    schema: { type: 'object', properties: {
      tup: { type: 'array', prefixItems: [{ type: 'string' }, { type: 'number', default: 1 }] },
    } },
    value: {},
    operations: [{ kind: 'write', path: '/tup', value: [null, 1] }],
  }, undefined, { taint: true });
  expect(result.output).toStrictEqual({ tup: [null, 1] });
  expect(handler).toHaveBeenCalledExactlyOnceWith({ emptyItem: true });
  expect(result.taint?.filter(({ origin }) => origin === 'step 1 delivery comparison.token')).toStrictEqual([
    { step: 1, origin: 'step 1 delivery comparison.token', holder: 'handler 0.0' },
  ]);
}, 60_000);
