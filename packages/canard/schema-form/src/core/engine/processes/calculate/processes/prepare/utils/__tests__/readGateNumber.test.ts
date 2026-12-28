import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { blueprint } from '@/schema-form/core/engine/processes/compile';

import type { GateInput } from '../../../../structures/contract/types/graphInput';
import { buildGraphInput } from '../buildGraphInput';
import { compileGraph } from '../compileGraph';
import { readGateNumber } from '../compileGraph/utils/compileSelectionField/readGateNumber';

const number = { type: 'number' };
const property = { properties: { e: { $ref: '#/$defs/A' } } };
const first = { controls: { active: './g === 1' } };
const second = { controls: { active: './g !== 1' } };
const active = { controls: { active: '../x === 1' } };
const child = { ...number, ...active };
const schema = (allOf: object[], c = child) => ({
  type: 'object',
  properties: { g: number },
  allOf,
  $defs: { A: { type: 'object', properties: { x: number, c } } },
}) as AuthoredSchema;

function countGates(input: AuthoredSchema) {
  const compiled = compileGraph(buildGraphInput(blueprint(input)));
  if (typeof compiled === 'string') throw new Error(compiled);
  return compiled.graph.boundGates?.size;
}

const pair = [{ ...first, ...property }, { ...second, ...property }];

it('keeps the child active while only the second referring fragment applies', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: schema(pair),
    defaultValue: { g: 0, e: { x: 1, c: 4 } } as never,
  });
  for (const g of [1, 0]) {
    expect(root.outputValue).toEqual({ g: 1 - g, e: { x: 1, c: 4 } });
    root.find('/g')!.setValue(g);
  }
  expect(root.find('/e/c')?.value).toBe(4);
});

it('distinguishes the outer condition even when the immediate prerequisite is the same', () => {
  const nested = { ...active, type: 'object', properties: { x: number, c: child } };
  expect(countGates(schema(pair, nested))).toBe(6);
});

it('shares one decision per gate when both references enter through the same condition', () => {
  expect(countGates(schema([{ ...first, allOf: [property, property] }]))).toBe(2);
});

it('keys prerequisites by polarity and distance from the gate, independent of the reading child', () => {
  const base: GateInput = {
    condition: { literal: false },
    schemaPath: '#/allOf/0',
    isOfField: false,
    host: { climbSteps: 0 },
    negated: false,
    prerequisites: [],
  };
  const numbers = { byText: new Map(), byGate: new Map() };
  const key = (host: number, owner: number, negated: boolean) =>
    readGateNumber(numbers, {
      ...base,
      schemaPath: '#/properties/c',
      host: { climbSteps: host },
      prerequisites: [{ ...base, host: { climbSteps: owner }, negated }],
    });
  expect(key(0, 1, false)).toBe(key(1, 2, false));
  expect(key(0, 1, false)).not.toBe(key(0, 1, true));
  expect(key(0, 1, false)).not.toBe(key(0, 2, false));
  expect(readGateNumber(numbers, base)).toBe(
    readGateNumber(numbers, { ...base, negated: true }),
  );
});
