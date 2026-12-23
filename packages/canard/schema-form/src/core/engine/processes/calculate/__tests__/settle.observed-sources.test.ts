import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';

import { conflictSourceForms } from '../../../__tests__/fixtures/conflictSourceForms';
import { step } from '../../../__tests__/step-reference/step';
import type { Schema } from '../../../__tests__/step-reference/types';
import { compareSelectedFieldHistory } from './fixtures/compareSelectedFieldHistory';

it.each([
  { name: 'p then q', reverse: false, recover: false, loopOnP: true },
  { name: 'q then p', reverse: true, recover: false, loopOnP: true },
  { name: 'recovery', reverse: false, recover: true, loopOnP: true },
  { name: 'plain gate on p', reverse: false, recover: false, loopOnP: false },
])(
  'compares the installed terminal source after an independent Solve failure ($name)',
  ({ reverse, recover, loopOnP: isLoopOnField }) => {
    const p = {
      controls: {
        active: isLoopOnField
          ? './force || (./loop && ./p/x === 2)'
          : './force',
      },
      properties: { p: { options: { terminal: true } } },
    };
    const q = {
      controls: { active: './a && ./q/y === 1' },
      properties: { q: { options: { terminal: true } } },
    };
    const schema: Schema = {
      type: 'object',
      properties: {
        force: { type: 'boolean' },
        loop: { type: 'boolean' },
        a: { type: 'boolean' },
        p: { type: 'object', properties: { x: { type: 'number' } } },
        q: { type: 'object', properties: { y: { type: 'number' } } },
      },
      allOf: reverse ? [q, p] : [p, q],
    };
    const load = {
      kind: 'load',
      value: { force: true, loop: true, a: true, q: { y: '1' }, p: { x: '2' } },
    } as const;
    const initial = step(schema, undefined, load);
    expect(initial.error?.kind).toBe('solve');
    expect(initial.readings.get('/p')).toMatchObject({
      strategy: 'terminal',
      keptSource: { x: '2' },
    });

    const forceOff = { path: '/force', value: false };
    compareSelectedFieldHistory(
      schema,
      recover
        ? [
            load,
            forceOff,
            { path: '/a', value: false },
            { path: '/loop', value: false },
          ]
        : [load, forceOff],
    );
  },
);

it.each([
  {
    name: 'holds the split payload when an unrelated Solve failure interrupts a close',
    loop: true,
  },
  { name: 'lists no descendants when the close succeeds', loop: false },
])('$name', ({ loop }) => {
  const schema: Schema = {
    type: 'object',
    properties: {
      force: { type: 'boolean' },
      loop: { type: 'boolean', default: true },
      t: { type: 'boolean' },
      h: { type: 'boolean' },
      r: { type: 'object', properties: { x: { type: 'number' } } },
      p: {
        type: 'object',
        properties: {
          x: { type: 'number' },
          y: { type: 'number', controls: { active: '../../h' } },
        },
      },
    },
    allOf: [
      {
        controls: { active: './force || (./loop && ./r/x === 2)' },
        properties: { r: { options: { terminal: true } } },
      },
      {
        controls: { active: './t' },
        properties: { p: { options: { terminal: true } } },
      },
    ],
  };
  const load = {
    kind: 'load',
    value: {
      force: true,
      loop,
      t: false,
      h: false,
      r: { x: '2' },
      p: { x: 1, y: 2 },
    },
  } as const;
  const forceOff = { path: '/force', value: false };
  const close = { path: '/t', value: true };
  const initial = step(schema, undefined, load);
  const failed = step(schema, initial.state, forceOff);
  const closing = step(schema, failed.state, close);
  expect(closing.error?.kind).toBe(loop ? 'solve' : undefined);
  const source = loop ? { x: 1, y: 2 } : { x: 1 };
  expect(closing.readings.get('/p')).toMatchObject({
    strategy: 'terminal',
    keptSource: source,
    value: { x: 1 },
  });
  const { root, reports, thrownErrors } = startSceneRun({ schema }, load.value);
  expect(thrownErrors).toEqual([]);
  for (const { path, value } of [forceOff, close]) {
    const target = root.find(path);
    if (!target) throw Error('Missing target ' + path);
    if (loop)
      expect(() => target.setValue(value)).toThrow(
        'Settlement budget exceeded',
      );
    else target.setValue(value);
  }
  const field = root.find('/p');
  if (!field) throw Error('Missing terminal at /p');
  expect([field.strategy, field.source, field.value]).toStrictEqual([
    'terminal',
    source,
    { x: 1 },
  ]);
  const keptBelow = (path: string) => path.startsWith('/p/');
  expect
    .soft(root.inactiveValues.filter(({ path }) => keptBelow(path)))
    .toStrictEqual([]);
  expect.soft(field.inactiveValues).toStrictEqual([]);
  expect(reports.filter(({ level }) => level === 'error')).toHaveLength(
    loop ? 2 : 0,
  );
  compareSelectedFieldHistory(schema, [load, forceOff, close]);
});

it.each(conflictSourceForms)(
  'compares held source and misfit for $name',
  ({ name, schema, data, operations, path }) => {
    const load = { kind: 'load', value: data } as const;
    let reference = step(schema, undefined, load);
    for (const operation of operations)
      reference = step(schema, reference.state, operation);
    const reading = reference.readings.get(path);
    const isObjectFirst = name.endsWith('object first');
    if (isObjectFirst) {
      expect(reading).toMatchObject({
        keptSource: {},
        types: ['object'],
        value: { x: 1 },
      });
      expect(reading?.isMisfit).toBeUndefined();
    } else
      expect(reading).toMatchObject({
        isMisfit: true,
        keptSource: {},
        value: [],
      });
    if (isObjectFirst)
      return void compareSelectedFieldHistory(schema, [load, ...operations]);
    // Nothing below a value whose place has another type belongs to a field, so the array shows the whole value. No
    // reference settles a conflict this way.
    const { root } = startSceneRun({ schema }, data);
    const field = root.find(path);
    expect(field?.type).toBe('array');
    expect(field?.isMisfit).toBe(true);
    expect(field?.source).toEqual({ x: 1 });
  },
);
