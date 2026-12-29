import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

import { RECENT_LIMIT } from '../../../foundations/constants/recentLimit';
import { FieldNodeEventType } from '../../../structures/record';
import type { Calculator } from '../structures/contract/types/calculator';
import { observeEngineOperations, readEngineState } from './fixtures/engineObservers';

type Schema = Record<string, unknown>;

const number = { type: 'number' };
/** Enough conditions for more combinations than are kept. */
const FLAGS = Array.from({ length: 11 }, (_, index) => 'c' + index);
const INPUTS = 2 * RECENT_LIMIT + 50;
const when = (active: string, x: Schema): Schema => ({
  controls: { active },
  properties: { x },
});
/** Each condition gives `x` another title and `c0` gives it the one of `c1`. The last piece waits for two conditions. */
const row = {
  type: 'object',
  properties: Object.fromEntries(['a', 'b', 'x', ...FLAGS].map((name) => [name, number])),
  allOf: [
    ...FLAGS.map((flag, index) => when(`./${flag} === 1`, { title: 'T' + Math.max(index, 1) })),
    {
      controls: { active: './a === 1' },
      allOf: [when('./b === 1', { description: 'both' })],
    },
  ],
};
const open = () =>
  nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties: { p: { type: 'array', items: row } } } as any,
    defaultValue: { p: [{}, {}] },
  }) as FieldNode;
/** Turn one condition of the first row per input, so that every input brings a combination that never stood. */
const turnThrough = (root: FieldNode, inputs: number) => {
  const flags = FLAGS.map((flag) => root.find('/p/0/' + flag)!);
  for (let input = 1; input <= inputs; input++) {
    const flag = flags[Math.log2(input & -input)];
    flag.setValue((flag.value === 1 ? 0 : 1) as never);
  }
};
/** Open the form and list the selection plans of its engine. */
const openWithPlans = () => {
  const engines: Calculator[] = [];
  const stop = observeEngineOperations((engine) => void engines.push(engine));
  const root = open();
  stop();
  const { selectionAt } = readEngineState(engines[0]).state!;
  return { root, plans: [...new Set(selectionAt.filter((plan) => plan !== undefined))] };
};

it('gives a field that did not change the same selection, however many another row went through', () => {
  const root = open();
  const x = root.find('/p/1/x')!;
  const read = () => (x as any).__selectedDeclarationIds__;
  root.find('/p/1/c3')!.setValue(1 as never);
  const [selected, shown] = [read(), x.jsonSchema];
  turnThrough(root, INPUTS);
  // The decision is another one, and the same declarations apply.
  root.find('/p/1/a')!.setValue(1 as never);
  expect(read()).toBe(selected);
  expect(x.jsonSchema).toBe(shown);
  root.find('/p/1/b')!.setValue(1 as never);
  expect(x.jsonSchema).toHaveProperty('description', 'both');
});

it('gives equal settings of two selections as one object, and those before one turn', () => {
  const root = open();
  const x = root.find('/p/0/x')!;
  const set = (name: string, value: number) => root.find('/p/0/' + name)!.setValue(value as never);
  const plain = x.jsonSchema;
  set('c0', 1);
  const first = x.jsonSchema;
  expect(first).toHaveProperty('title', 'T1');
  set('c0', 0);
  expect(x.jsonSchema).toBe(plain);
  set('c1', 1);
  expect(x.jsonSchema).toBe(first);
});

it('tells no change where forgotten settings come back in content', () => {
  const root = open();
  const x = root.find('/p/0/x')!;
  let events = 0;
  root.find('/p/1/x')!.subscribe(({ type }) => {
    if (type & FieldNodeEventType.UpdateJsonSchema) events++;
  });
  const plain = structuredClone(x.jsonSchema);
  turnThrough(root, INPUTS);
  for (const flag of FLAGS) root.find('/p/0/' + flag)!.setValue(0 as never);
  expect(x.jsonSchema).toEqual(plain);
  expect(events).toBe(0);
});

it('holds a bounded number of selections, and always those that no condition decides', () => {
  const { root, plans } = openWithPlans();
  turnThrough(root, INPUTS);
  const count = ({ latest, earlier }: { latest: Map<string, unknown>; earlier?: Map<string, unknown> }) =>
    latest.size + (earlier?.size ?? 0);
  const held = plans.map(({ facts, keys }) => Math.max(count(facts), count(keys)));
  expect(Math.max(...held)).toBeGreaterThan(RECENT_LIMIT);
  expect(Math.max(...held)).toBeLessThanOrEqual(2 * RECENT_LIMIT);
  for (const { initial, loading, resolve } of plans)
    for (const lasting of [initial, loading])
      expect(resolve({ key: lasting.key, contributions: [] })).toBe(
        [initial, loading].find(({ key }) => key === lasting.key),
      );
});
