import { afterEach, describe, expect, it, vi } from 'vitest';

import { ajvConditionProvider } from '../../../__tests__/step-reference/ajvConditionProvider';
import { createGatePredicateSchema } from './fixtures/createGatePredicateSchema';
import { runOnStepReference } from './fixtures/runOnStepReference';
import { recordingValidator, mountAndWrite } from './fixtures/settle.gate-predicate-outputs.setup';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('unified gate predicates', () => {
  it.each(['active', 'if', 'discriminator'] as const)(
    '%s selects the same 80-branch shape in one stable-input wheel',
    (kind) => {
      const schema = createGatePredicateSchema(kind);
      const root = runOnStepReference(
        schema,
        () =>
          mountAndWrite(schema, recordingValidator([]), [
            ['kind', 'tag_79'],
            ['kind', 'tag_0'],
          ]),
        { switches: { conditionProvider: ajvConditionProvider() } },
      );
      expect(root.__outputValue__).toEqual({
        kind: 'tag_0',
        payload_0_a: 'A',
        payload_0_b: 1,
        payload_0_c: true,
      });
    },
  );
});
