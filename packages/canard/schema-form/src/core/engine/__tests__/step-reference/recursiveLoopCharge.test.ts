import { expect, it, vi } from 'vitest';

import { selfReadingRecursiveNode } from '../fixtures/selfReadingRecursiveNode';
import { ajvConditionProvider } from './ajvConditionProvider';
import { step } from './step';

/** Peak loop charge observed in this reference replay. */
const measurement = vi.hoisted(() => ({ peak: 0 }));

vi.mock('./solve', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./solve')>();
  const solve: typeof actual.solve = (fields, context, registers) => {
    const result = actual.solve(fields, context, registers);
    for (const { count } of registers.loopBudget.values())
      measurement.peak = Math.max(measurement.peak, count);
    return result;
  };
  return { ...actual, solve };
});

it('keeps a recursive gate within its loop allowance across restarts', () => {
  const result = step(
    selfReadingRecursiveNode,
    undefined,
    { kind: 'load', value: { hasChild: true } },
    { conditionProvider: ajvConditionProvider() },
  );
  expect(result.error).toMatchObject({
    kind: 'materialize',
    members: [{ path: '/child'.repeat(66), schemaPath: '#/$defs/Node/if' }],
  });
  expect(measurement.peak).toBeGreaterThan(0);
  expect(measurement.peak).toBeLessThanOrEqual(2);
});
