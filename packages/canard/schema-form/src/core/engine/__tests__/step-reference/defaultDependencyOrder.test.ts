import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { step } from './step';
import type { Schema } from './types';

it('waits for a liveness input in either declaration order', () => {
  const a = { type: 'boolean', default: true };
  const b = {
    type: 'number',
    default: 1,
    controls: { active: '../a !== true' },
  };
  const c = { type: 'number', controls: { derived: '../b' } };
  for (const properties of [
    { a, b, c },
    { b, a, c },
  ]) {
    const chosen: string[] = [];
    const result = step(
      { type: 'object', properties },
      undefined,
      { kind: 'load', value: {} },
      {},
      0,
      (event) => {
        if (event.kind === 'default') {
          if (chosen.length === 0)
            expect(new Set(event.orderPeers)).toEqual(new Set());
          chosen.push(event.path);
        }
      },
    );
    expect(result.error).toBeUndefined();
    expect(chosen).toEqual(['/a']);
    expect(result.readings.get('')?.output).toEqual({ a: true });
  }
});

it('a cyclic default group waits for an upstream group and then takes one member', () => {
  const a = { type: JSON_VALUE_TYPES, default: 'A0' };
  const b = { type: JSON_VALUE_TYPES, default: 'B0' };
  const g = { type: JSON_VALUE_TYPES, default: true };
  const allOf: Schema[] = [
    {
      controls: { active: './b === undefined && ./g === true' },
      properties: { a: { default: 'A1' } },
    },
    {
      controls: { active: './a === undefined' },
      properties: { b: { default: 'B1' } },
    },
  ];
  for (const { properties, defaults, output } of [
    {
      properties: { a, b, g },
      defaults: ['/g', '/a', '/b'],
      output: { a: 'A1', b: 'B0', g: true },
    },
    {
      properties: { b, a, g },
      defaults: ['/g', '/b', '/a'],
      output: { a: 'A0', b: 'B1', g: true },
    },
  ]) {
    const chosen: string[] = [];
    const result = step(
      { type: 'object', properties, allOf },
      undefined,
      { kind: 'load', value: {} },
      {},
      0,
      (event) => {
        if (event.kind === 'default') chosen.push(event.path);
      },
    );
    expect(result.error).toBeUndefined();
    expect(chosen).toEqual(defaults);
    expect(result.readings.get('')?.output).toEqual(output);
  }
});
