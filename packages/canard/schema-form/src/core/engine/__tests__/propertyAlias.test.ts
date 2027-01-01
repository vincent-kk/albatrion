import { describe, expect, it } from 'vitest';

import type { FieldNode } from '@/schema-form/core/surface';

import { openForm } from './fixtures/listShown';

const number = { type: 'number' };
const read = (root: FieldNode, address: string) => {
  const node = root.find(address);
  if (!node) return undefined;
  const { value, isVisible, isReadOnly, jsonSchema } = node;
  const { $ref, ...shown } = jsonSchema as Record<string, unknown>;
  return { reference: $ref, state: { value, isVisible, isReadOnly, shown } };
};

describe('a field that refers to another field', () => {
  it.each<[string, object]>([
    ['a formula that waits for a field', { derived: '../v + 1', watch: '../w' }],
    ['a condition to show it', { visible: '../v !== 5' }],
    ['a condition to lock it', { readOnly: '../v === 5' }],
    ['a condition to have it', { active: '../w !== 1' }],
  ])('has %s as the field itself has, whichever is written first', (_, controls) => {
    const a = { ...number, title: 'a', presentation: { hint: 'a' }, controls };
    const b = { $ref: '#/properties/a' };
    for (const properties of [{ a, b }, { b, a }]) {
      const root = openForm(
        { type: 'object', properties: { v: number, w: number, ...properties } },
        { v: 3, w: 0 },
      );
      const seen = [JSON.stringify(read(root, '/a')?.state)];
      for (const [name, value] of [['v', 5], ['w', 1], ['v', 6]] as const) {
        root.find(`/${name}`)!.setValue(value as never);
        const [one, other] = [read(root, '/a'), read(root, '/b')];
        expect(other?.state).toEqual(one?.state);
        if (one) expect([one.reference, other?.reference]).toEqual([undefined, b.$ref]);
        seen.push(JSON.stringify(one?.state));
      }
      // Each control changes what the field is while the inputs change.
      expect(new Set(seen).size).toBeGreaterThan(1);
    }
  });

  it.each<[string, object]>([
    ['lock', { readOnly: './v === 1' }],
    ['hide', { visible: './v !== 1' }],
  ])('has on every level below the root the condition to %s it that the root states for itself', (_, controls) => {
    const root = openForm(
      {
        type: ['object', 'null'],
        title: 'root',
        controls,
        properties: { v: number, next: { $ref: '#' } },
      },
      { v: 1, next: { v: 1, next: { v: 2, next: null } } },
    );
    const [top, one, two] = ['', '/next', '/next/next'].map((address) =>
      address ? read(root, address)! : { reference: undefined, state: { isVisible: root.isVisible, isReadOnly: root.isReadOnly } },
    );
    const { isVisible, isReadOnly } = top.state;
    expect(one.state).toMatchObject({ isVisible, isReadOnly });
    expect([two.state.isVisible, two.state.isReadOnly]).not.toEqual([isVisible, isReadOnly]);
    expect([one.reference, two.reference]).toEqual(['#', '#']);
  });
});
