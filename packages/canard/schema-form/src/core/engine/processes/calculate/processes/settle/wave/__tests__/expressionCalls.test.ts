import { expect, it } from 'vitest';

import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

const number = { type: 'number' } as const;

it('calls a formula, a state expression and an if again only when what it reads changes', () => {
  const calls = { formula: 0, visible: 0, guard: 0 };
  const root = buildFieldNodeTree({
    jsonSchema: {
      type: 'object',
      properties: {
        x: number,
        other: number,
        d: { ...number, controls: { derived: '@.formula(../x)' } },
        v: { ...number, controls: { visible: '@.visible(../x)' } },
      },
      if: { properties: { x: { const: 2 } }, required: ['x'] },
      then: { title: 'Two' },
    },
    defaultValue: { x: 1, other: 1, v: 1 },
    validator: {
      compile: () => () => null,
      compileGuard: () => (value) => {
        calls.guard++;
        return (value as { x?: number }).x === 2;
      },
    },
    context: {
      formula: (x: number) => {
        calls.formula++;
        return x + 1;
      },
      visible: () => {
        calls.visible++;
        return true;
      },
    },
  }) as FieldNode;
  mountFieldNode(root);
  Object.assign(calls, { formula: 0, visible: 0, guard: 0 });

  root.find('/other')!.setValue(2);
  root.find('/v')!.setValue(2);
  expect(calls).toEqual({ formula: 0, visible: 0, guard: 0 });

  root.find('/x')!.setValue(2);
  expect(calls).toEqual({ formula: 1, visible: 1, guard: 1 });
  expect(root.outputValue).toEqual({ x: 2, other: 2, d: 3, v: 2 });
});

it('keeps what a formula read although its expression changes the array it receives', () => {
  const root = buildFieldNodeTree({
    jsonSchema: {
      type: 'object',
      properties: {
        x: number,
        d: {
          ...number,
          controls: { derived: '[../x + 1, dependencies.fill(0)][0]' },
        },
      },
    },
    defaultValue: { x: 1 },
  }) as FieldNode;
  mountFieldNode(root);
  root.find('/x')!.setValue(5);
  expect(root.outputValue).toEqual({ x: 5, d: 6 });
  root.find('/x')!.setValue(0);
  expect(root.outputValue).toEqual({ x: 0, d: 1 });
});

it('runs a formula that threw and then returned in one input no more in the next one', () => {
  let calls = 0;
  const root = buildFieldNodeTree({
    jsonSchema: {
      type: 'object',
      properties: {
        x: number,
        y: { ...number, controls: { derived: '../x + 1' } },
        other: number,
        // `y` follows `x` one wave later, so the formula first sees them apart.
        d: { ...number, controls: { derived: '@.read((../x), (../y))' } },
      },
    },
    defaultValue: { x: 1, y: 2, other: 1 },
    context: {
      read: (x: number, y: number) => {
        calls++;
        if (y !== x + 1) throw new Error('apart');
        return x + y;
      },
    },
  }) as FieldNode;
  mountFieldNode(root);
  root.find('/x')!.setValue(5);
  expect(root.outputValue).toEqual({ x: 5, y: 6, other: 1, d: 11 });
  calls = 0;
  root.find('/other')!.setValue(2);
  expect(calls).toBe(0);
});
