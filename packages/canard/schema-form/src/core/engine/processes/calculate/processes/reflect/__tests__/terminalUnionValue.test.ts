import { expect, it } from 'vitest';

import { buildFieldNodeTree, mountFieldNode } from '../../../../../../surface';
import { play } from '../../../../../__tests__/step-reference/play';
import { step } from '../../../../../__tests__/step-reference/step';
import type { AuthoredSchema } from '../../../../../foundations/types/jsonSchema';

/** Named, repeated and fixed declarations are all valid terminal places. */
const positions = ['property', 'item', 'tuple'] as const;
/** An opaque object value in a union with no declared children. */
const union = { type: ['object', 'string'] } as const;
/** A separate candidate can own one of the same object's keys. */
const branch = {
  type: 'object',
  properties: { x: { type: 'number' } },
} as const;

it.each(positions)(
  'keeps the whole terminal union at the %s position',
  (position) => {
    for (const placement of ['base', 'conditioned', 'with branch'] as const) {
      const isProperty = position === 'property';
      const path = isProperty ? '/v' : '/v/0';
      const childrenAt = (field: AuthoredSchema) =>
        isProperty
          ? { properties: { v: field } }
          : position === 'item'
            ? { items: field }
            : { prefixItems: [field] };
      const selector = isProperty ? './' : '../';
      const placementSchema = {
        ...(placement === 'base' ? childrenAt(union) : {}),
        allOf:
          placement === 'base'
            ? []
            : [
                { controls: { active: selector + 'a' }, ...childrenAt(union) },
                ...(placement === 'with branch'
                  ? [
                      {
                        controls: { active: selector + 'b' },
                        ...childrenAt(branch),
                      },
                    ]
                  : []),
              ],
      };
      const schema: AuthoredSchema = {
        type: 'object',
        properties: {
          ...(isProperty && placement === 'base' ? { v: union } : {}),
          a: { type: 'boolean' },
          b: { type: 'boolean' },
          send: {
            type: 'boolean',
            controls: {
              injectTo: (value: unknown) =>
                value === true ? { [path]: { y: 5 } } : undefined,
            },
          },
          ...(!isProperty && { v: { type: 'array', ...placementSchema } }),
        },
        ...(isProperty && { allOf: placementSchema.allOf }),
      };
      const initial = {
        a: true,
        b: false,
        send: false,
        v: isProperty ? { x: 3 } : [{ x: 3 }],
      };
      const root = buildFieldNodeTree({ jsonSchema: schema });
      mountFieldNode(root, initial);
      let reference = play(schema, initial);
      for (const [operation, value, ...expectedReading] of [
        ['load', { x: 3 }],
        ['setValue', { x: 4 }],
        ['path', { y: 5 }],
        ['setValue', { x: 6 }],
        ['setValue', 'text'],
        ['setValue', { y: 7 }],
        ['setValue', { x: 8 }],
        ['setValue', [9], undefined],
        ['setValue', { y: 10 }],
      ] as const) {
        const target = root.find(path);
        if (!target) throw new Error('Expected the union field');
        if (operation === 'setValue') {
          target.setValue(value);
          reference = step(schema, reference.state, { path, value });
        } else if (operation === 'path') {
          root.find('/send')?.setValue(true);
          reference = step(schema, reference.state, {
            path: '/send',
            value: true,
          });
        }
        const label = placement + ' ' + operation;
        const reading = reference.readings.get(path);
        const expected = expectedReading.length ? expectedReading[0] : value;
        expect.soft(reading?.value, label).toEqual(expected);
        expect.soft(target.type, label).toBe('union');
        expect.soft(target.strategy, label).toBe('terminal');
        expect.soft(target.children, label).toBeNull();
        expect.soft(root.find(path + '/x'), label).toBeNull();
        expect.soft(target.value, label).toEqual(reading?.value);
        expect.soft(target.outputValue, label).toEqual(
          expected === undefined && !isProperty ? null : expected,
        );
        expect
          .soft(root.outputValue, label)
          .toEqual(reference.readings.get('')?.output);
      }
    }
  },
);
