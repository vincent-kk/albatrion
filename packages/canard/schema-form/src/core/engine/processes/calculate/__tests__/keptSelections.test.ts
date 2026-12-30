import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';

import { ANSWERS_LIMIT } from '../processes/prepare/constants/answersLimit';
import type { Calculator } from '../structures/contract/types/calculator';
import { observeEngineOperations, readEngineState } from './fixtures/engineObservers';

const number = { type: 'number' };
/** Conditions for more combinations than are kept. */
const FLAGS = Array.from({ length: 9 }, (_, index) => 'c' + index);
const INPUTS = 5 * ANSWERS_LIMIT;
/** Each condition gives `x` another title. */
const row = {
  type: 'object',
  properties: Object.fromEntries(['a', 'x', ...FLAGS].map((name) => [name, number])),
  allOf: FLAGS.map((flag) => ({
    controls: { active: `./${flag} === 1` },
    properties: { x: { title: flag } },
  })),
};
/** Open two rows and list the selection plans of the engine. */
const open = () => {
  const engines: Calculator[] = [];
  const stop = observeEngineOperations((engine) => void engines.push(engine));
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties: { p: { type: 'array', items: row } } } as AuthoredSchema,
    defaultValue: { p: [{}, {}] } as never,
  });
  stop();
  const { selectionAt } = readEngineState(engines[0]).state!;
  return { root, plans: [...new Set(selectionAt.filter((plan) => plan !== undefined))] };
};
/** Turn one condition of the first row per input, so that every input brings a combination that never stood. */
const turnThrough = (root: ReturnType<typeof open>['root'], look: () => void) => {
  const flags = FLAGS.map((flag) => root.find('/p/0/' + flag)!);
  for (let input = 1; input <= INPUTS; input++) {
    const flag = flags[Math.log2(input & -input)];
    flag.setValue((flag.value === 1 ? 0 : 1) as never);
    look();
  }
};

it('keeps no more selections than the limit where each input brings another one', () => {
  const { root, plans } = open();
  let most = 0;
  turnThrough(root, () => {
    for (const { facts, keys } of plans)
      most = Math.max(most, facts.entries.size, keys.entries.size);
  });
  expect(most).toBe(ANSWERS_LIMIT);
});

it('leaves a field its selection while the same declarations apply, however many another row went through', () => {
  const { root } = open();
  const x = root.find('/p/1/x')!;
  const read = () => Reflect.get(x, '__selectedDeclarationIds__');
  root.find('/p/1/c3')!.setValue(1 as never);
  const [selected, shown] = [read(), x.jsonSchema];
  turnThrough(root, () => {});
  // Asks the conditions of the row again, and the same declarations apply.
  root.find('/p/1/c4')!.setValue(0 as never);
  expect(read()).toBe(selected);
  expect(x.jsonSchema).toBe(shown);
});

it('gives the facts that no condition decides as one object for good', () => {
  const { root, plans } = open();
  turnThrough(root, () => {});
  for (const { initial, loading, resolve } of plans)
    for (const { key } of [initial, loading])
      expect(resolve({ key, contributions: [] })).toBe(
        [initial, loading].find((lasting) => lasting.key === key),
      );
});
