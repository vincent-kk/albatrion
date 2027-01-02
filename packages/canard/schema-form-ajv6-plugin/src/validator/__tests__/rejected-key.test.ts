import type { JSONSchema } from '@canard/schema-form';
import Ajv from 'ajv';
import { describe, expect, it } from 'vitest';

import { transformDataPath } from '../utils/validationIssue/transformDataPath';
import { ajvValidatorPlugin } from '../validatorPlugin';

describe('FRAGMENT-020 FRAGMENT-053 rejectedKey', () => {
  it('keeps a false property issue on its value', () => {
    const [issue] = transformDataPath([
      {
        keyword: 'false schema',
        dataPath: '.x',
        schemaPath: '#/properties/x/false schema',
        params: {},
      },
    ]);
    expect(issue.dataPath).toBe('/x');
    expect(issue).not.toHaveProperty('rejectedKey');
  });

  it.each([
    [{ type: 'object', additionalProperties: false }, { x: 1 }, 'x'],
    [{ type: 'object', propertyNames: { pattern: '^a' } }, { x: 1 }, 'x'],
    [{ type: 'object', not: { required: ['x'] } }, { x: 1 }, 'x'],
  ] as const)('identifies one rejected key', async (schema, value, key) => {
    ajvValidatorPlugin.bind!(new Ajv({ allErrors: true }));
    // The public JSONSchema type excludes boolean child schemas, which Ajv 6 accepts.
    const issues = await ajvValidatorPlugin.compile(schema as unknown as JSONSchema)(value);
    expect(issues?.find((issue) => issue.keyword === 'propertyNames') ?? issues?.[0])
      .toMatchObject({ dataPath: '', rejectedKey: key });
    expect(issues?.every((issue) => issue.rejectedKey === key)).toBe(true);
  });

  it('leaves a multi-name not required rejection at the host', async () => {
    ajvValidatorPlugin.bind!(new Ajv({ allErrors: true }));
    const issues = await ajvValidatorPlugin.compile({ type: 'object', not: { required: ['x', 'y'] } })({ x: 1, y: 2 });
    expect(issues?.[0]?.rejectedKey).toBeUndefined();
  });
});

it('reads a negative key below a URI-encoded schema token', async () => {
  const name = '이름 %/~';
  const root = { type: 'object', properties: { [name]: { not: { required: ['blocked'] } } } } as const;
  const issues = await ajvValidatorPlugin.compile(root)({ [name]: { blocked: true } });
  expect(issues?.find(({ keyword }) => keyword === 'not')).toMatchObject({
    dataPath: '/이름 %~1~0',
    rejectedKey: 'blocked',
  });
});
