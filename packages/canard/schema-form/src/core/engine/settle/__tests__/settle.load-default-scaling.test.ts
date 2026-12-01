import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { JSONSchema } from '@/schema-form/types';

import { ValidationMode } from '../../types/state';

/** Segment construction and initial-source checks during one load. */
const counts = vi.hoisted(() => ({ segments: 0, checks: 0 }));

vi.mock('@/schema-form/helpers/jsonPointer', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@/schema-form/helpers/jsonPointer')>();
  return {
    ...original,
    appendSegment: (...args: Parameters<typeof original.appendSegment>) => {
      counts.segments++;
      return original.appendSegment(...args);
    },
  };
});

vi.mock('../utils/loadProtection/acceptsInitialValue', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('../utils/loadProtection/acceptsInitialValue')>();
  return {
    ...original,
    acceptsInitialValue: (
      ...args: Parameters<typeof original.acceptsInitialValue>
    ) => {
      counts.checks++;
      return original.acceptsInitialValue(...args);
    },
  };
});

/** Recursive object with a numeric field eligible for a default at each level. */
const deepSchema = {
  $ref: '#/$defs/link',
  $defs: {
    link: {
      type: 'object',
      properties: {
        v: { type: 'number', default: 1 },
        next: { $ref: '#/$defs/link' },
      },
    },
  },
} satisfies JSONSchema;

/** One level of supplied input, before the numeric default is filled. */
interface Link {
  /** The final level has no child. */
  next?: Link;
}

/**
 * Load one form and record how much work it did.
 * @param jsonSchema - Schema providing the defaults at the measured places
 * @param defaultValue - Supplied input, excluding the numeric defaults
 * @param filledCount - Required number of numeric defaults at value 1
 * @returns The two operation counts, after verifying the load filled the form
 */
function measureLoad(
  jsonSchema: JSONSchema,
  defaultValue: Record<string, unknown>,
  filledCount: number,
) {
  counts.segments = 0;
  counts.checks = 0;
  const root = nodeFromJSONSchema({
    jsonSchema,
    defaultValue,
    validationMode: ValidationMode.None,
  });
  const measured = { ...counts };
  let filled = 0;
  root.visitSubtree((node) => {
    if (node.value === 1) filled++;
  });
  expect(filled).toBe(filledCount);
  expect(measured.segments).toBeGreaterThan(0);
  expect(measured.checks).toBeGreaterThan(0);
  return measured;
}

it('bounds segment construction and acceptance checks for deep load defaults', () => {
  const results = [25, 50, 100].map((depth) => {
    let value: Link = {};
    for (let level = 0; level < depth; level++) value = { next: value };
    return measureLoad(deepSchema, { ...value }, depth + 1);
  });
  if (process.env.SETTLE_SCALING_PROBE)
    console.info('deep load defaults:', results);
  expect(results[2].segments).toBeLessThanOrEqual(9 * results[1].segments);
  expect(results[2].checks).toBeLessThanOrEqual(4.6 * results[1].checks);
});

it('bounds load default work on a flat form to quadratic growth', () => {
  const results = [100, 200, 400].map((count) => {
    const properties = Object.fromEntries(
      Array.from({ length: count }, (_, index) => [
        `v${index}`,
        { type: 'number', default: 1 } as const,
      ]),
    );
    return measureLoad({ type: 'object', properties }, {}, count);
  });
  if (process.env.SETTLE_SCALING_PROBE)
    console.info('flat load defaults:', results);
  expect(results[2].segments).toBeLessThanOrEqual(4.6 * results[1].segments);
  expect(results[2].checks).toBeLessThanOrEqual(4.6 * results[1].checks);
});
