import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { SetValueOption } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import * as compiler from '../processes/calculate/processes/prepare/utils/compileGraph';
import { compileRoot } from '../processes/calculate/processes/prepare/utils/compileGraph/utils/compileRoot';
import { readAdmissionFeatures } from '../processes/calculate/processes/prepare/utils/compileGraph/utils/readAdmissionFeatures';

const number = { type: 'number' };
const ref = { $ref: '#/$defs/N' };

beforeEach(() => {
  vi.spyOn(compiler, 'compileGraph').mockImplementation((input) =>
    compileRoot(input, readAdmissionFeatures(input.root)),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
});

it.each([
  ['allOf', 'object', 'a'],
  ['allOf', 'object', 'b'],
  ['allOf', 'list', 'a'],
  ['oneOf', 'object', 'a'],
  ['oneOf', 'list', 'a'],
])('reads the decided prerequisite of each %s branch through a recursive %s starting at %s', (group, route, start) => {
  const list = route === 'list';
  const tagged = group === 'oneOf';
  const place = (entry: object) => list ? { type: 'array', items: entry } : entry;
  const next = place(ref);
  const branches = ['a', 'b'].map((key, index) => tagged
    ? { properties: { kind: { ...number, const: index }, next } }
    : { controls: { active: '/' + key + ' === 1 && ./go === 1' }, properties: { next } });
  const extra = {
    controls: { active: './go === 1' },
    properties: { next: place({
      controls: { active: '/on === 1' },
      properties: { w: { ...number, default: 7 } },
    }) },
  };
  const node = {
    type: ['object', 'null'],
    properties: { v: number, go: number },
    ...(tagged
      ? { controls: { discriminator: 'kind' }, oneOf: branches, allOf: [extra] }
      : { allOf: [...branches, extra] }),
  };
  const child = (value: object) => list ? [value] : value;
  const last = { v: 1, go: 0, ...(tagged && { kind: 2 }), next: list ? [] : null };
  const middle = { v: 0, go: 1, ...(tagged && { kind: 1 }), next: child(last) };
  const top = { v: 1, go: 1, ...(tagged && { kind: 0 }), next: child(middle) };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { top: ref, a: number, b: number, on: number },
      $defs: { N: node },
    } as AuthoredSchema,
    defaultValue: { a: Number(start === 'a'), b: Number(start === 'b'), on: 0, top } as never,
  });
  const path = list ? '/top/next/0' : '/top/next/next';
  root.find('/on')!.setValue(1);
  for (const choice of [1, 2, 0]) {
    expect(root.find(path + '/w')?.value).toBe(7);
    if (!list) expect(root.find(path + '/v')?.value).toBeUndefined();
    if (tagged) root.find('/top/kind')!.setValue(choice % 2);
    else root.setValue({ a: Number(choice !== 1), b: Number(choice !== 0) }, SetValueOption.Merge);
  }
  expect(root.find(path + '/w')?.value).toBe(7);
  root.find('/on')!.setValue(0);
  expect(root.find(path + '/w')).toBeNull();
});

it('decides the fragment at a deeper occurrence after the gate on its enclosing shell', () => {
  const node = { type: ['object', 'null'], properties: { v: number, next: ref } };
  const d = { ...number, controls: { derived: '../v + 1' } };
  const y = { ...number, controls: { active: '/show === 1' } };
  const fragment = { properties: { d, y }, controls: { active: './v === 1' } };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { on: number, hold: number, show: number, rows: ref },
      $defs: { N: { ...node, allOf: [fragment] } },
    } as AuthoredSchema,
    defaultValue: {
      on: 1, hold: 1, show: 1,
      rows: { v: 0, y: 3, next: { v: 0, y: 2, next: { v: 1, y: 1, next: null } } },
    } as never,
  });
  expect(root.find('/rows/next/next/d')?.value).toBe(2);
  expect(root.find('/rows/next/next/y')?.value).toBe(1);
  root.find('/show')!.setValue(0);
  expect(root.find('/rows/next/next/y')).toBeNull();
  root.find('/rows/next/v')!.setValue(1);
  expect(root.find('/rows/next/d')?.value).toBe(2);
});
