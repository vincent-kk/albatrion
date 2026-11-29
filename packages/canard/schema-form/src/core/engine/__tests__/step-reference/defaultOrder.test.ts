import { expect, it } from 'vitest';

import { catalogue } from './scene-comparison/catalogue';
import { classifyScene } from './scene-comparison/classifyScene';
import { step } from './step';
import type { Schema } from './types';

it('chooses defaults after their selectors in the fill scenes', () => {
  const ids = [
    'fills/default-chosen-by-a-filled-default',
    'fills/chain-of-gated-defaults',
  ];
  const entries = catalogue.filter(({ scene }) => ids.includes(scene.id));
  expect(entries).toHaveLength(3);
  for (const entry of entries)
    for (const mode of entry.scene.modes)
      expect(
        classifyScene(entry, mode).classification,
        entry.line + ' ' + mode,
      ).toBe('same');
});

it('fills the prerequisite, ancestor, and remaining child when the ancestor is authored first', () => {
  const schema = {
    properties: {
      o: { properties: { a: { default: 'C' }, b: { default: 'Q' } } },
      g: { default: 'on' },
    },
    allOf: [
      {
        controls: { active: './g === "on"' },
        properties: { o: { default: { a: 'P' } } },
      },
    ],
  };
  const defaults: string[] = [];
  const result = step(
    schema,
    undefined,
    { kind: 'load', value: {} },
    {},
    0,
    (event) => {
      if (event.kind === 'default') defaults.push(event.path);
    },
  );
  expect(defaults).toEqual(['/g', '/o', '/o/b']);
  expect(result.readings.get('')?.output).toEqual({
    g: 'on',
    o: { a: 'P', b: 'Q' },
  });
});

it('uses document order for a cycle of default selectors at different depths', () => {
  const a = { default: 'A0' };
  const box = {
    properties: { b: { default: 'B0' } },
    allOf: [
      {
        controls: { active: '../a === "A0"' },
        properties: { b: { default: 'B1' } },
      },
    ],
  };
  const allOf = [
    {
      controls: { active: './box/b === "B0"' },
      properties: { a: { default: 'A1' } },
    },
  ];
  const authored: Schema = { properties: { a, box }, allOf };
  const reordered: Schema = { properties: { box, a }, allOf };
  expect(
    step(authored, undefined, { kind: 'load', value: {} }).readings.get('')
      ?.output,
  ).toEqual({ a: 'A0', box: { b: 'B1' } });
  expect(
    step(reordered, undefined, { kind: 'load', value: {} }).readings.get('')
      ?.output,
  ).toEqual({ a: 'A1', box: { b: 'B0' } });
});
