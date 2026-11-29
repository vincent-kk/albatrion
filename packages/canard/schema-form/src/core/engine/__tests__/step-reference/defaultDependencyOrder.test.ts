import { expect, it } from 'vitest';

import { step } from './step';
import type { Schema } from './types';

it('document order can hide a later default before its derived reader sees it', () => {
  const a = { type: 'boolean', default: true };
  const b = {
    type: 'number',
    default: 1,
    controls: { active: '../a !== true' },
  };
  const c = { type: 'number', controls: { derived: '../b' } };
  const orders = [
    { properties: { a, b, c }, defaults: ['/a'], output: { a: true } },
    {
      properties: { b, a, c },
      defaults: ['/b', '/a'],
      output: { a: true, c: 1 },
    },
  ];
  for (const { properties, defaults, output } of orders) {
    const chosen: string[] = [];
    const result = step(
      { properties },
      undefined,
      { kind: 'load', value: {} },
      {},
      0,
      (event) => {
        if (event.kind === 'default') {
          if (chosen.length === 0)
            expect(new Set(event.orderPeers)).toEqual(new Set(['/a', '/b']));
          chosen.push(event.path);
        }
      },
    );
    expect(result.error).toBeUndefined();
    expect(chosen).toEqual(defaults);
    expect(result.readings.get('')?.output).toEqual(output);
  }
});

it('a cyclic default group waits for an upstream group and then takes one member', () => {
  const a = { default: 'A0' };
  const b = { default: 'B0' };
  const g = { default: true };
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
      { properties, allOf },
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
