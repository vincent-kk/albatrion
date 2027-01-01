import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

import type * as reading from '../../utils/outputs/readFormerEnd';

/** How often somebody asked where a list ended before the input and found no number. */
const counted = vi.hoisted(() => ({ times: 0 }));
vi.mock('../../utils/outputs/readFormerEnd', async (load) => {
  const { readFormerEnd } = await load<typeof reading>();
  return {
    readFormerEnd: (former: Parameters<typeof readFormerEnd>[0]) => {
      if (former.end === undefined) counted.times++;
      return readFormerEnd(former);
    },
  };
});

/** Counting passes every empty row at the end of the list. The handlers ask in each wave, and so does the commit. */
it('does not count the empty end a list had before an input again', () => {
  const number = { type: 'number' };
  const formula = (derived: string) => ({ ...number, controls: { derived } });
  const row = {
    a: { ...number, controls: { inject: () => undefined } },
    b: formula('/x * 1'),
    c: formula('../b * 1'),
  };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        x: number,
        rows: {
          type: 'array',
          options: { omitTrailingEmpty: true },
          items: { type: 'object', properties: row },
        },
      },
    },
    defaultValue: { x: 1, rows: [{ a: 1, b: 1, c: 1 }] },
  } as unknown as Parameters<
    typeof nodeFromJSONSchema
  >[0]) as unknown as FieldNode;
  counted.times = 0;
  root.find('/x')?.setValue(2);
  expect(root.outputValue).toEqual({ x: 2, rows: [{ a: 1, b: 2, c: 2 }] });
  expect(counted.times).toBe(0);
});
