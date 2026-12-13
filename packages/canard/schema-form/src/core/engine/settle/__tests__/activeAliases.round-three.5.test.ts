import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

const tree = (jsonSchema: any, defaultValue?: any) =>
  nodeFromJSONSchema({ jsonSchema, defaultValue });

/** Inline every local `$ref` (non-recursive schemas only). */
const inline = (schema: any, root: any = schema): any => {
  if (Array.isArray(schema)) return schema.map((definition) => inline(definition, root));
  if (schema === null || typeof schema !== 'object') return schema;
  if (typeof schema.$ref === 'string') {
    let target = root;
    for (const segment of schema.$ref.slice(2).split('/')) target = target[segment];
    const { $ref, ...rest } = schema;
    return inline({ ...inline(target, root), ...rest }, root);
  }
  const out: any = {};
  for (const key of Object.keys(schema)) {
    if (key === '$defs') continue;
    out[key] = inline(schema[key], root);
  }
  return out;
};

const withDefinition = (Q: any, properties: any) => ({
  type: 'object',
  properties,
  $defs: { Q },
});

const twoDepths = (Q: any) =>
  withDefinition(Q, {
    flag: { type: 'boolean', default: false },
    x: { $ref: '#/$defs/Q' },
    g: {
      type: 'object',
      properties: {
        flag: { type: 'boolean', default: true },
        y: { $ref: '#/$defs/Q' },
      },
    },
  });

describe('edge controls alone in a reused template with an outer path', () => {
  it('E2 resetInteraction only', () => {
    const definition = {
      type: 'object',
      properties: {
        a: { type: 'string', default: 'v' },
        t: {
          type: 'string',
          controls: { resetInteraction: '../../flag === true' },
        },
      },
    };
    const schema = twoDepths(definition);
    const read = (innerSchema: any) => {
      const root = tree(innerSchema, { g: { flag: false } });
      root.find('/g/y/t')!.setValue('typed');
      const before = root.find('/g/y/t')!.isEdited;
      root.find('/g/flag')!.setValue(true);
      const after = root.find('/g/y/t')!.isEdited;
      return { before, after };
    };
    expect(read(schema)).toEqual(read(inline(schema)));
  });
});
