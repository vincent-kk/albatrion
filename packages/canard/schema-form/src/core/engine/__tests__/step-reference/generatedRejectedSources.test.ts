import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { step } from './step';

it('loads values through explicit kinds on metadata and mixed-literal fields', () => {
  for (const field of [
    { type: JSON_VALUE_TYPES },
    { type: JSON_VALUE_TYPES, title: 'Metadata only' },
    { type: JSON_VALUE_TYPES, enum: ['word', 7] },
  ]) {
    const schema = { type: 'object', properties: { focus: field } };
    const result = step(schema, undefined, {
      kind: 'load',
      value: { focus: 'word' },
    });
    expect(result.error).toBeUndefined();
    expect(result.readings.get('/focus')?.value).toBe('word');
  }
});
