import { afterEach, describe, expect, it, vi } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';

import { createGatePredicateSchema } from './fixtures/createGatePredicateSchema';
import { runOnStepReference } from './fixtures/runOnStepReference';
import { recordingValidator, mountAndWrite } from './fixtures/settle.gate-predicate-outputs.setup';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('unified gate predicates', () => {

  it('runs the discriminator tag table against per-gate shadow evaluation', () => {
    const schema = createGatePredicateSchema('discriminator', 3);
    const root = runOnStepReference(schema, () =>
      mountAndWrite(schema, createTestValidator(), [['kind', 'tag_2']]),
    );
    expect(root.__outputValue__).toEqual({
      kind: 'tag_2',
      payload_2_a: 'A',
      payload_2_b: 1,
      payload_2_c: true,
    });
  });

  it('keeps whole-host guards sensitive to an earlier entry in the same wheel', () => {
    const calls: unknown[] = [];
    // The reference's condition provider compiles a guard without its root, so it cannot resolve this `$ref`.
    const root = mountAndWrite(
      {
        type: 'object',
        $defs: { needsA: { required: ['a'] } },
        properties: { enabled: { type: 'boolean', default: false } },
        allOf: [
          {
            controls: { active: './enabled' },
            properties: { a: { type: 'string', default: 'A' } },
          },
          {
            if: { $ref: '#/$defs/needsA' },
            then: { properties: { b: { type: 'string', default: 'B' } } },
          },
        ],
      },
      recordingValidator(calls),
      [['enabled', true]],
    );
    expect(calls).toContainEqual({ enabled: true, a: 'A' });
    expect(root.__outputValue__).toEqual({ enabled: true, a: 'A', b: 'B' });
  });
});
