import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

import type * as settling from '../utils/settleBaseline';

/** Whether the next commit stops once it has published everything. */
const stop = vi.hoisted(() => ({ isArmed: false }));
vi.mock('../utils/settleBaseline', async (load) => {
  const { settleBaseline } = await load<typeof settling>();
  return {
    settleBaseline: (...call: Parameters<typeof settleBaseline>) => {
      if (stop.isArmed) {
        stop.isArmed = false;
        throw new RangeError('stopped');
      }
      return settleBaseline(...call);
    },
  };
});

/** The engine gives up its own copy of a list with an input that stops here, so the published list tells its end. */
it('calls the handler of a row that a later one hides after an input that stopped in its commit', () => {
  const observed: unknown[] = [];
  const inject = (value: unknown, { dataPath }: { dataPath: string }) =>
    void (dataPath === '/rows/1' && observed.push(value));
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          options: { omitTrailingEmpty: true },
          items: { type: ['number', 'null'], controls: { inject } },
        },
      },
    },
    defaultValue: { rows: [1, null, 5] },
  } as unknown as Parameters<
    typeof nodeFromJSONSchema
  >[0]) as unknown as FieldNode;
  const last = root.find('/rows/2');
  stop.isArmed = true;
  expect(() => last?.setValue(null)).toThrow('stopped');
  expect(root.outputValue).toEqual({ rows: [1, null, 5] });
  observed.length = 0;
  last?.setValue(null);
  expect(root.outputValue).toEqual({ rows: [1] });
  expect(observed).toEqual([undefined]);
});
