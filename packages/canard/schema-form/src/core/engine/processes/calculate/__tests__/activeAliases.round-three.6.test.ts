import { describe, expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import {
  dispatchMount,
  dispatchContextChange as setContext,
} from '../../dispatch';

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

describe('context reads in a reused active-only template', () => {
  it('C1 both referrers follow a context change', async () => {
    const definition = {
      type: 'object',
      properties: {
        a: { type: 'string', default: 'v' },
        t: {
          type: 'string',
          default: 't',
          controls: { active: '@.on === true' },
        },
      },
    };
    const schema = twoDepths(definition);
    const read = (innerSchema: any) => {
      const { root } = createDispatchTree(innerSchema);
      setContext(root, { on: false });
      dispatchMount(root, {});
      const before = root.__outputValue__;
      setContext(root, { on: true });
      return { before, after: root.__outputValue__ };
    };
    expect(read(schema)).toEqual(read(inline(schema)));
  });
});
