import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';

/**
 * Measure the live heap after pending jobs and V8's collection have finished.
 * @param collect - Full garbage collector exposed to the test worker.
 * @returns Live heap size in bytes.
 */
async function readRetainedBytes(collect: () => void): Promise<number> {
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  for (let pass = 0; pass < 4; pass++) collect();
  return process.memoryUsage().heapUsed;
}

it('releases earlier solutions after repeated root writes', async () => {
  setFlagsFromString('--expose-gc');
  const collect: unknown = globalThis.gc ?? runInNewContext('gc');
  if (typeof collect !== 'function') throw new Error('Expected V8 GC');
  const fields = Array.from({ length: 100 }, (_, index) => `field${index}`);
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: Object.fromEntries(
      fields.map((field) => [field, { type: 'string' }]),
    ),
  });
  const before = await readRetainedBytes(() => collect());
  for (let index = 0; index < 200; index++)
    root.setValue(
      Object.fromEntries(fields.map((field) => [field, `${field}-${index}`])),
    );
  const growth = (await readRetainedBytes(() => collect())) - before;
  expect(root.find('/field99')?.value).toBe('field99-199');
  expect(growth).toBeLessThanOrEqual(15 * 1024 * 1024);
});
