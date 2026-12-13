import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';

import type { AuthoredSchema } from '../../../../types/jsonSchema';
import { ValidationMode } from '../../../../types/state';
import type { CorpusRoot } from './types';

const validator = createTestValidator();

/**
 * Mount a form the way the facts file did, with change-time validation.
 * @param schema - Authored schema
 * @param value - Load input
 * @param context - Form context, when the scene reads one
 * @returns The mounted root
 */
export function mountForm(
  schema: AuthoredSchema,
  value: unknown,
  context?: Record<string, unknown>,
): CorpusRoot {
  return nodeFromJSONSchema({
    jsonSchema: schema,
    defaultValue: value,
    validationMode: ValidationMode.OnChange,
    validator,
    context,
  });
}
