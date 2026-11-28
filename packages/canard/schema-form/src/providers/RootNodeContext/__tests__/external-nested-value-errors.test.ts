import { assert, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { readNestedValueErrors } from '@/schema-form/__tests__/fixtures/readNestedValueErrors';

import { applyFormErrors } from '../utils/applyFormErrors';

const schema = {
  type: 'object',
  properties: {
    host: {
      type: 'object',
      properties: {
        inactive: { type: 'string', controls: { active: false } },
      },
    },
    sender: { type: 'string' },
  },
} as const;

it.each(['Form errors', 'root setExternalErrors', 'child setExternalErrors'])(
  '%s assigns the undefined position to the nearest node’s nested issue list',
  (source) => {
    const root = nodeFromJSONSchema({
      jsonSchema: schema,
      defaultValue: { host: {}, sender: 'value' },
      deferMountValidation: true,
    });
    const host = root.find('/host');
    const sender = root.find('/sender');
    assert.isNotNull(host);
    assert.isNotNull(sender);
    expect(root.find('/host/inactive')).toBeNull();
    expect(root.find('/host/unknown/inner')).toBeNull();

    const undefinedPosition = {
      dataPath: '/host/unknown/inner',
      message: 'Unknown',
    };
    const absentField = { dataPath: '/host/inactive', message: 'Inactive' };
    const errors = [undefinedPosition, absentField];
    if (source === 'Form errors') applyFormErrors(root, errors);
    else if (source === 'root setExternalErrors')
      root.setExternalErrors(errors);
    else sender.setExternalErrors(errors);

    expect(root.globalErrors).toEqual(errors);
    expect.soft(readNestedValueErrors(host)).toEqual([undefinedPosition]);
    expect.soft(readNestedValueErrors(root)).toEqual([]);
    expect(readNestedValueErrors(sender)).toEqual([]);
  },
);
