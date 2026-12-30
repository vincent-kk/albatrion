import { expect, it, vi } from 'vitest';

import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { blueprint } from '@/schema-form/core/engine/processes/compile';

import { buildGraphInput } from '../buildGraphInput';
import { compileGraph } from '../compileGraph';

const indexed = vi.hoisted(() => ({ steps: 0 }));
vi.mock('../compileGraph/utils/standings/addRank', async (load) => {
  const { addRank } = await load<typeof import('../compileGraph/utils/standings/addRank')>();
  return {
    addRank: (...given: Parameters<typeof addRank>) => {
      indexed.steps += given[1].length;
      addRank(...given);
    },
  };
});

/** Count the steps of ranks that a compilation puts into its index. */
function countSteps(properties: object): number {
  indexed.steps = 0;
  const schema = { type: 'object', properties, $defs: { D: { type: 'number' } } } as AuthoredSchema;
  expect(typeof compileGraph(buildGraphInput(blueprint(schema)))).toBe('object');
  return indexed.steps;
}

/** A field that takes one definition twice, so that its place depends on the way. */
const twice = { allOf: [{ $ref: '#/$defs/D' }, { $ref: '#/$defs/D' }] };

it('puts each rank into the index once, however many fields stand beside each other', () => {
  const [few, more, many] = [16, 32, 64].map((fields) =>
    countSteps(Object.fromEntries(Array.from({ length: fields }, (_, at) => [`f${at}`, twice]))),
  );
  expect(few).toBeGreaterThan(0);
  expect(more / few).toBeLessThan(2.1);
  expect(many / more).toBeLessThan(2.1);
});

it('puts each rank into the index once, however deep the fields lie', () => {
  const nest = (levels: number): object =>
    levels === 0 ? twice : { type: 'object', properties: { v: twice, next: nest(levels - 1) } };
  const [few, more, many] = [16, 32, 64].map((levels) => countSteps({ p: nest(levels) }));
  // A rank is as long as its field lies deep, so twice the levels have four times the steps.
  expect(few).toBeGreaterThan(0);
  expect(more / few).toBeLessThan(4.2);
  expect(many / more).toBeLessThan(4.2);
});
