import { describe, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';

const work = vi.hoisted(() => ({ walks: 0, steps: 0 }));
vi.mock('../../../../structures/state/utils/selections/walkSlot', async (load) => {
  const actual = await load<typeof import('../../../../structures/state/utils/selections/walkSlot')>();
  return {
    ...actual,
    walkSlot: (...given: Parameters<typeof actual.walkSlot>) => {
      work.walks++;
      return actual.walkSlot(...given);
    },
  };
});
vi.mock('../../../../structures/state/utils/selections/extendStanding', async (load) => {
  const actual = await load<typeof import('../../../../structures/state/utils/selections/extendStanding')>();
  return {
    ...actual,
    extendStanding: (...given: Parameters<typeof actual.extendStanding>) => {
      const standing = actual.extendStanding(...given);
      work.steps += standing.rank.length;
      return standing;
    },
  };
});

const number = { type: 'number' };
const refer = (name: string) => ({ $ref: `#/$defs/${name}` });

/**
 * Load a recursion that two pieces bring back on every level, with handlers on each that all write to one field. A level opens the
 * next one, so every wave runs the handlers of one level.
 * @param levels - How many levels open.
 * @param handlers - How many handlers a level has. Each writes its number.
 * @param isApart - Whether each handler comes from a definition of its own that two pieces bring, or all from one piece.
 * @returns How often the ways to an address were walked, and how many steps the ranks had that were written out on the way.
 */
function countWork(levels: number, handlers: number, isApart: boolean) {
  const next = { properties: { next: { ...refer('A'), controls: { active: `../k < ${levels}` } } } };
  const writers = Array.from({ length: handlers }, (_, index) => ({
    [`x${index}`]: { ...number, default: index + 1, controls: { inject: (value: unknown) => ({ '../open': value }) } },
  }));
  const pieces = isApart
    ? writers.flatMap((_, index) => [refer(`X${index}`), refer(`X${index}`)])
    : [{ properties: Object.assign({}, ...writers) }];
  work.walks = 0;
  work.steps = 0;
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { r: refer('A') },
      $defs: {
        ...Object.fromEntries(writers.map((properties, index) => [`X${index}`, { properties }])),
        A: {
          allOf: [
            { properties: { k: { ...number, controls: { derived: '(../../k ?? 0) + 1' } }, open: number } },
            ...pieces,
            next,
            next,
          ],
        },
      },
    } as unknown as AuthoredSchema,
    defaultValue: { r: {} } as never,
  });
  for (const level of [0, levels - 1])
    expect(root.find(`/r${'/next'.repeat(level)}/open`)?.value).toBe(handlers);
  return { ...work };
}

describe.each<[string, boolean, readonly number[]]>([
  ['from one piece', false, [1, 2, 4]],
  ['each from a definition that two pieces bring', true, [2, 4]],
])('the handlers of a level, %s', (_, isApart, counts) => {
  it.each(counts)('are put in order without writing out the levels around them: %i of them', (handlers) => {
    const [few, more, many] = [50, 100, 200].map((levels) => countWork(levels, handlers, isApart));
    // Zero would tell that a unit has another name now and nothing was counted.
    expect(few.walks).toBeGreaterThan(0);
    expect(few.steps).toBeGreaterThan(0);
    for (const kind of ['walks', 'steps'] as const) {
      expect(more[kind] / few[kind], kind).toBeLessThan(2.1);
      expect(many[kind] / more[kind], kind).toBeLessThan(2.1);
    }
  });
});
