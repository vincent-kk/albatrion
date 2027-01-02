import { describe, expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { find } from '../../../structures/record/navigation';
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

describe('context reads: which controls follow a context change at the second referrer', () => {
  const runContext = async (definitionSchema: any, extra?: any) => {
    const base = twoDepths(definitionSchema);
    const schema = extra
      ? { ...base, properties: { ...base.properties, extra } }
      : base;
    const read = (innerSchema: any) => {
      const { root } = createDispatchTree(innerSchema);
      setContext(root, { on: false });
      dispatchMount(root, {});
      const state = () => ({
        value: root.__outputValue__,
        visible: [
          find(root, '/x/t')?.isVisible,
          find(root, '/g/y/t')?.isVisible,
        ],
        readOnly: [
          find(root, '/x/t')?.isReadOnly,
          find(root, '/g/y/t')?.isReadOnly,
        ],
      });
      const before = state();
      setContext(root, { on: true });
      return { before, after: state() };
    };
    return { ref: read(schema), inline: read(inline(schema)) };
  };
  const field = (controls: any) => ({
    type: 'object',
    properties: {
      a: { type: 'string', default: 'v' },
      t: { type: 'string', default: 't', controls },
    },
  });

  it('C2 visible reading context', async () => {
    const result = await runContext(field({ visible: '@.on === true' }));
    expect(result.ref).toEqual(result.inline);
  });

  it('C3 readOnly reading context', async () => {
    const result = await runContext(field({ readOnly: '@.on === true' }));
    expect(result.ref).toEqual(result.inline);
  });

  it('C4 active reading context with an unrelated path-reading visible control', async () => {
    const result = await runContext(field({ active: '@.on === true' }), {
      type: 'string',
      controls: { visible: '../flag === true' },
    });
    expect(result.ref).toEqual(result.inline);
  });

  it('C5 derived reading context', async () => {
    const result = await runContext(field({ derived: '(@).on ? "yes" : "no"' }));
    expect(result.ref).toEqual(result.inline);
  });
});
