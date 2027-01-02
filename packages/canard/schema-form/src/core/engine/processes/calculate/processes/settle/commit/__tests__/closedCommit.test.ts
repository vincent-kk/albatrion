import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

import type * as settling from '../utils/settleBaseline';

/** Whether an input has closed, and the calls of the author's functions before and after that. */
const input = vi.hoisted(() => ({ isClosed: false, before: 0, after: 0 }));
vi.mock('../utils/settleBaseline', async (load) => {
  const { settleBaseline } = await load<typeof settling>();
  return {
    settleBaseline: (...call: Parameters<typeof settleBaseline>) => {
      settleBaseline(...call);
      input.isClosed = true;
    },
  };
});

/** Count a call of what the author wrote. */
const count = () => void (input.isClosed ? input.after++ : input.before++);

/** Nothing undoes an error that is thrown after an input has closed, so nothing of the author's runs there. */
it('asks no condition, formula or handler after an input has closed', () => {
  const inject = (value: unknown) => {
    count();
    return typeof value === 'number' ? { '../sum': value + 1 } : undefined;
  };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              v: { type: 'number', controls: { inject } },
              sum: { type: 'number' },
              twice: { type: 'number', controls: { derived: '../v * @.two' } },
              odd: { type: 'number', controls: { active: '../v % @.two === 1' } },
            },
          },
        },
      },
    },
    defaultValue: { rows: [{ v: 1, odd: 5 }] },
    context: {
      get two() {
        count();
        return 2;
      },
    },
  } as unknown as Parameters<
    typeof nodeFromJSONSchema
  >[0]) as unknown as FieldNode;
  for (const write of [
    () => root.find('/rows/0/v')?.setValue(2),
    () => root.setValue({ rows: [{ v: 3, odd: 1 }, { v: 4 }] }),
    () => root.find('/rows/1')?.setValue({ v: 5 }),
  ]) {
    input.isClosed = false;
    input.before = 0;
    write();
    expect(input.isClosed).toBe(true);
    expect(input.before).toBeGreaterThan(0);
  }
  expect(root.outputValue).toEqual({
    rows: [
      { v: 3, sum: 4, twice: 6, odd: 1 },
      { v: 5, sum: 6, twice: 10 },
    ],
  });
  expect(input.after).toBe(0);
});
