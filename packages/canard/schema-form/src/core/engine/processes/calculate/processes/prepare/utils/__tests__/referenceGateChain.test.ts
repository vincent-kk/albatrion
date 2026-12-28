import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { blueprint } from '@/schema-form/core/engine/processes/compile';

import { buildGraphInput } from '../buildGraphInput';
import { compileGraph } from '../compileGraph';

const number = { type: 'number' };
const reference = (index: number) => ({ $ref: `#/$defs/T${index}` });

/** Every target reads the same input, so one write reaches every condition. */
function chain(length: number, uses: number, rows: number) {
  const $defs = Object.fromEntries(Array.from({ length }, (_, index) => [
    `T${index}`,
    {
      ...(index ? reference(index - 1) : number),
      controls: { active: `@.isOpen(${index}, /g)` },
    },
  ]));
  const field = reference(length - 1);
  const properties = Object.fromEntries(Array.from({ length: uses }, (_, i) => [
    `e${i}`, rows ? { type: 'array', items: field } : field,
  ]));
  return { type: 'object', properties: { g: number, ...properties }, $defs } as AuthoredSchema;
}

it.each([
  { length: 1, uses: 1, rows: 0 },
  { length: 1, uses: 2, rows: 0 },
  { length: 3, uses: 1, rows: 0 },
  { length: 11, uses: 1, rows: 0 },
  { length: 1, uses: 1, rows: 3 },
  { length: 3, uses: 2, rows: 3 },
  { length: 11, uses: 1, rows: 3 },
])('binds a condition once per template and evaluates it once per field (conditions $length, uses $uses, rows $rows)', ({ length, uses, rows }) => {
  const jsonSchema = chain(length, uses, rows);
  const compiled = compileGraph(buildGraphInput(blueprint(jsonSchema)));
  if (typeof compiled === 'string') throw new Error(compiled);
  let evaluators = 0;
  for (const graph of compiled.facts.keys())
    evaluators += graph.boundGates?.size ?? 0;
  // Lists of one definition share the template of their rows, and with it the conditions of a row.
  expect.soft(evaluators).toBe(length * (rows ? 1 : uses));

  const isOpen = vi.fn((index: number, g: number) => g !== index + 100);
  const values = Object.fromEntries(Array.from({ length: uses }, (_, i) => [
    `e${i}`, rows ? Array(rows).fill(4) : 4,
  ]));
  const root = nodeFromJSONSchema({
    jsonSchema,
    defaultValue: { g: 0, ...values } as never,
    context: { isOpen },
  });
  for (const g of [1, 2]) {
    isOpen.mockClear();
    root.find('/g')!.setValue(g);
    expect(root.outputValue).toEqual({ g, ...values });
    expect.soft(isOpen).toHaveBeenCalledTimes(length * uses * (rows || 1));
    for (let index = 0; index < length; index++)
      expect(isOpen).toHaveBeenCalledWith(index, g);
  }
});
