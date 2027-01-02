import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

const NUMBER = { type: 'number' };
type Controls = Readonly<Record<string, unknown>>;

/** Open a form with the object `o`, whose field `p` gets settings. */
const open = (o: object, value: object, definitions = {}) =>
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { on: NUMBER, o },
      ...definitions,
    } as Parameters<typeof nodeFromJSONSchema>[0]['jsonSchema'],
    defaultValue: { on: 0, o: value },
  }) as FieldNode;
/** The entry of `controls.fields` that gives `p` its settings. */
const toChild = (controls: Controls) => ({
  fields: [{ targets: ['p'], controls }],
});
const readField = (root: FieldNode) => {
  const p = root.find('/o/p');
  return p && [p.value, p.isVisible, p.isReadOnly, p.isDisabled];
};

/** The Lean model answers for values and conditions (`parent-settings` of the boundary table); it has no presentation flags. */
describe('settings a field gives its child', () => {
  it.each(['visible', 'readOnly', 'disabled'])(
    'decide %s as the child itself does with the path one step longer',
    (flag) => {
      const properties = (p = {}) => ({ v: NUMBER, p: { ...NUMBER, ...p } });
      const given = open(
        {
          type: 'object',
          properties: properties(),
          controls: toChild({ [flag]: './v === 1 && /on === 0' }),
        },
        { v: 1, p: 2 },
      );
      const own = open(
        {
          type: 'object',
          properties: properties({
            controls: { [flag]: '../v === 1 && /on === 0' },
          }),
        },
        { v: 1, p: 2 },
      );
      const readings = [given, own].map((root) => {
        const seen = [readField(root)];
        for (const [path, value] of [['/o/v', 2], ['/o/v', 1], ['/on', 1]] as const) {
          root.find(path)!.setValue(value);
          seen.push(readField(root));
        }
        return seen;
      });
      expect(readings[0]).toEqual(readings[1]);
      expect(new Set(readings[0].map(String)).size).toBe(2);
    },
  );

  it.each([
    ['a default', { default: 5 }],
    ['a formula', { derived: './v + 5' }],
    ['a condition', { active: './v === 1' }],
  ])('apply as %s where a piece names a child that it does not declare', (_, controls) => {
    const values = [{}, { properties: { p: {} } }].map((declared) => {
      const root = open(
        {
          type: 'object',
          properties: { v: NUMBER, p: NUMBER },
          allOf: [
            { controls: { active: '/on === 0', ...toChild(controls) }, ...declared },
          ],
        },
        { v: 1 },
      );
      const seen = [root.outputValue];
      for (const [path, value] of [['/o/v', 2], ['/on', 1], ['/on', 0]] as const) {
        root.find(path)!.setValue(value);
        seen.push(root.outputValue);
      }
      return seen;
    });
    expect(values[0]).toEqual(values[1]);
  });

  it.each(['oneOf', 'anyOf'])(
    'of a branch of %s supply only where that branch alone declares the child',
    (keyword) => {
      const branch = {
        properties: { p: NUMBER },
        controls: toChild({ default: 5 }),
      };
      const outputs = [[branch], [branch, { properties: { p: NUMBER } }]].map(
        (branches) => open({ type: 'object', [keyword]: branches }, {}).outputValue,
      );
      expect(outputs).toEqual([{ on: 0, o: { p: 5 } }, { on: 0 }]);
    },
  );

  it.each(['null', 'string'])(
    'of a branch of the type %s, which gives no children, leave the child of another branch alone',
    (type) => {
      const properties = { p: NUMBER };
      const branches = [
        { type, properties, controls: toChild({ active: false }) },
        { type: 'object', properties },
      ];
      const value = { v: 1, p: 3 };
      const root = open(
        { type: ['object', type], properties: { v: NUMBER }, anyOf: branches },
        value,
      );
      expect(root.outputValue).toEqual({ on: 0, o: value });
      root.find('/o/v')!.setValue(2);
      expect(root.find('/o/p')!.value).toBe(3);
    },
  );

  it('make no field of a name that no declaration in effect has', () => {
    const o = (controls: object) => ({
      type: 'object',
      properties: { v: NUMBER },
      allOf: [{ controls: { active: '/on === 1' }, properties: { p: NUMBER } }],
      controls,
    });
    const value = { v: 1, p: 'kept' };
    for (const controls of [{}, toChild({ default: 5 })]) {
      const root = open(o(controls), value);
      expect(root.outputValue).toEqual({ on: 0, o: value });
      expect(root.find('/o/p')).toBeNull();
    }
  });

  it('yield to what the child states, except that every condition has to hold', () => {
    const root = open(
      {
        type: 'object',
        properties: {
          v: NUMBER,
          p: { ...NUMBER, default: 3, controls: { active: '../v < 3' } },
        },
        controls: toChild({ default: 5, active: './v > 0' }),
      },
      { v: 1 },
    );
    expect(root.outputValue).toEqual({ on: 0, o: { v: 1, p: 3 } });
    for (const [v, isShown] of [[0, false], [2, true], [3, false]] as const) {
      root.find('/o/v')!.setValue(v);
      expect(root.find('/o/p') !== null).toBe(isShown);
    }
  });

  it('hide a field that comes back in itself, on every level', () => {
    const level = { $ref: '#/$defs/level' };
    const definitions = {
      $defs: {
        level: {
          type: 'object',
          properties: { v: NUMBER, next: level },
          controls: {
            fields: [{ targets: ['next'], controls: { active: './v === 1' } }],
          },
        },
      },
    };
    const root = open(level, { v: 1, next: { v: 1, next: { v: 2 } } }, definitions);
    expect(root.find('/o/next/next')).not.toBeNull();
    expect(root.find('/o/next/next/next')).toBeNull();
    root.find('/o/next/v')!.setValue(0);
    expect(root.outputValue).toEqual({ on: 0, o: { v: 1, next: { v: 0 } } });
  });

  it.each(['unsetValue', 'resetInteraction'])(
    'are refused by name where they hold %s',
    (rule) => {
      const o = {
        type: 'object',
        properties: { v: NUMBER, p: NUMBER },
        controls: toChild({ [rule]: './v === 1' }),
      };
      expect(() => open(o, { v: 1 })).toThrow('controls.' + rule);
    },
  );
});
