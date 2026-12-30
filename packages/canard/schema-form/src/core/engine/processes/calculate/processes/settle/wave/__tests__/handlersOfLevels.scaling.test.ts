import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';

const walks = vi.hoisted(() => ({ count: 0 }));
vi.mock('../../../../structures/state/utils/selections/walkSlot', async (load) => {
  const actual = await load<typeof import('../../../../structures/state/utils/selections/walkSlot')>();
  return {
    ...actual,
    walkSlot: (...given: Parameters<typeof actual.walkSlot>) => {
      walks.count++;
      return actual.walkSlot(...given);
    },
  };
});

const number = { type: 'number' };
const again = { $ref: '#/$defs/A' };

/**
 * Load a recursion that two pieces bring back on every level, with a handler on each. A level opens the next one, so every wave runs
 * the handler of one level alone.
 * @param levels - How many levels open.
 * @returns How often the ways to an address were walked.
 */
function countWalks(levels: number): number {
  const next = { properties: { next: { ...again, controls: { active: `../k < ${levels}` } } } };
  walks.count = 0;
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { r: again },
      $defs: {
        A: {
          allOf: [
            {
              properties: {
                k: { ...number, controls: { derived: '(../../k ?? 0) + 1' } },
                x: { ...number, default: 1, controls: { inject: (value: unknown) => ({ '../open': value }) } },
                open: number,
              },
            },
            next,
            next,
          ],
        },
      },
    } as unknown as AuthoredSchema,
    defaultValue: { r: {} } as never,
  });
  expect(root.find(`/r${'/next'.repeat(levels - 1)}/open`)?.value).toBe(1);
  return walks.count;
}

it('walks the ways of a recursion no more often than it has levels while each wave runs one handler', () => {
  const [few, more, many] = [50, 100, 200].map(countWalks);
  // Zero would tell that the walk has another name now and nothing was counted.
  expect(few).toBeGreaterThan(0);
  expect(more / few).toBeLessThan(2.1);
  expect(many / more).toBeLessThan(2.1);
});
