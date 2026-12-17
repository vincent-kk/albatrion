import { afterEach, describe, expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { FieldNodeEventType } from '../../../structures/record';
import { WriteOption } from '../../../foundations/types/value';
import { dispatchMount, dispatchSetValue } from '../../dispatch';

afterEach(() => vi.restoreAllMocks());

// filid:contract settle-reference-preservation
describe('H2 reference preservation', () => {

  it('keeps unchanged ancestors public values and shape identities after derived restoration', () => {
    const { root } = createDispatchTree({
      type: 'object',
      properties: {
        outer: {
          type: 'object',
          properties: {
            group: {
              type: 'object',
              properties: {
                value: {
                  type: 'number',
                  controls: { derived: '/drive * 0' },
                },
              },
            },
          },
        },
        drive: {
          type: 'number',
          controls: {
            injectTo: (value: unknown) => ({ '/other': 10 + Number(value) }),
          },
        },
        other: { type: 'number' },
        switcher: {
          type: 'object',
          properties: {
            flag: { type: 'boolean' },
            gated: { type: 'string', controls: { active: '../flag' } },
          },
        },
      },
    });
    dispatchMount(
      root,
      {
        outer: { group: { value: 0 } },
        drive: 0,
        other: 1,
        switcher: { flag: false },
      },
      WriteOption.Overwrite,
      { deferValidation: true },
    );
    const outer = root.__childrenByName__!.outer;
    const group = outer.__childrenByName__!.group;
    const before = [outer, group].map((node) => ({
      node,
      value: Reflect.get(node, 'value'),
      outputValue: Reflect.get(node, 'outputValue'),
      children: node.children,
      schema: node.__schema__,
      isActive: node.isActive,
      revision: node.__revisionLedger__[FieldNodeEventType.UpdateValue] ?? 0,
    }));
    const previousOther = root.__childrenByName__!.other.__value__;

    dispatchSetValue(
      root,
      { drive: 1, outer: { group: { value: 1 } } },
      WriteOption.Merge,
    );

    expect(root.__childrenByName__!.other.__value__).not.toBe(previousOther);
    for (const previous of before) {
      const node = previous.node;
      expect(Reflect.get(node, 'value')).toBe(previous.value);
      expect(Reflect.get(node, 'outputValue')).toBe(previous.outputValue);
      expect(node.children).toBe(previous.children);
      expect(node.__schema__).toBe(previous.schema);
      expect(node.isActive).toBe(previous.isActive);
      expect(node.__revisionLedger__[FieldNodeEventType.UpdateValue] ?? 0).toBe(
        previous.revision,
      );
    }
    expect(Reflect.get(Object(root.__value__), 'outer')).toBe(
      outer.__outputValue__,
    );
    expect(Reflect.get(Object(outer.__value__), 'group')).toBe(
      group.__outputValue__,
    );
  });
});
